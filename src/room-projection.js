const pi = Math.PI;
const turn = 2 * pi;

function rotate(x, y, angle) {
  return [
    x * Math.cos(angle) + y * Math.sin(angle),
    y * Math.cos(angle) - x * Math.sin(angle),
  ];
}

export function panoramaPoint({ yaw, pitch, aspect, vertical }, x, y, perspective) {
  const halfWidth = aspect * vertical;
  if (!perspective) {
    const halfHeight = Math.atan(vertical) / pi;
    const center = Math.max(halfHeight, Math.min(1 - halfHeight, 0.5 - pitch / pi));
    return {
      u: (0.5 + (yaw + x * Math.atan(halfWidth)) / turn + 1) % 1,
      v: center - y * halfHeight,
    };
  }
  const [up, forward] = rotate(y * vertical, 1, pitch);
  const [right, depth] = rotate(x * halfWidth, forward, yaw);
  return {
    u: 0.5 + Math.atan2(right, depth) / turn,
    v: 0.5 - Math.atan2(up, Math.hypot(right, depth)) / pi,
  };
}

export function createPanoramaView(canvas) {
  let renderer;
  try {
    renderer = createPerspectiveView(canvas);
  } catch {
    const replacement = canvas.cloneNode();
    canvas.replaceWith(replacement);
    canvas = replacement;
    renderer = createStripView(canvas);
  }

  return {
    ...renderer,
    resize(width, height) {
      const density = Math.min(window.devicePixelRatio || 1, 2);
      const pixelsWide = Math.round(width * density);
      const pixelsHigh = Math.round(height * density);
      if (canvas.width === pixelsWide && canvas.height === pixelsHigh) return false;
      canvas.width = pixelsWide;
      canvas.height = pixelsHigh;
      return true;
    },
  };
}

const vertexSource = `
attribute vec2 aCorner;
varying vec2 vCorner;

void main() {
  vCorner = aCorner;
  gl_Position = vec4(aCorner, 0.0, 1.0);
}
`;

const fragmentSource = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uRoom;
uniform vec2 uField;
uniform vec2 uYaw;
uniform vec2 uPitch;
uniform float uTear;
varying vec2 vCorner;

void main() {
  float band = step(-0.54, vCorner.y) * (1.0 - step(-0.39, vCorner.y));
  band -= 0.44 * step(0.37, vCorner.y) * (1.0 - step(0.49, vCorner.y));
  vec2 flatRay = (vCorner + vec2(uTear * band * 2.0, 0.0)) * uField;
  float up = flatRay.y * uPitch.y + uPitch.x;
  float forward = uPitch.y - flatRay.y * uPitch.x;
  float right = flatRay.x * uYaw.y + forward * uYaw.x;
  float depth = forward * uYaw.y - flatRay.x * uYaw.x;
  vec2 point = vec2(
    0.5 + atan(right, depth) / 6.28318530718,
    0.5 - atan(up, length(vec2(right, depth))) / 3.14159265359
  );
  gl_FragColor = texture2D(uRoom, point);
}
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const reason = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(reason);
  }
  return shader;
}

function createPerspectiveView(canvas) {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: "low-power",
  });
  if (!gl) throw new Error("WebGL unavailable");

  const program = gl.createProgram();
  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program));
  }
  gl.useProgram(program);

  const corner = gl.getAttribLocation(program, "aCorner");
  const field = gl.getUniformLocation(program, "uField");
  const yawRotation = gl.getUniformLocation(program, "uYaw");
  const pitchRotation = gl.getUniformLocation(program, "uPitch");
  const tearOffset = gl.getUniformLocation(program, "uTear");
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  return {
    perspective: true,
    setTexture(source) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    },
    draw({ yaw, pitch, aspect, vertical }, tear) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(field, vertical * aspect, vertical);
      gl.uniform2f(yawRotation, Math.sin(yaw), Math.cos(yaw));
      gl.uniform2f(pitchRotation, Math.sin(pitch), Math.cos(pitch));
      gl.uniform1f(tearOffset, tear);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

function createStripView(canvas) {
  const context = canvas.getContext("2d", { alpha: false });
  const buffer = document.createElement("canvas");
  const copy = buffer.getContext("2d", { alpha: false });
  let source;
  return {
    perspective: false,
    setTexture(panorama) {
      source = panorama;
    },
    draw(camera, tear) {
      const center = panoramaPoint(camera, 0, 0, false);
      const spanWidth = Math.atan(camera.vertical * camera.aspect) / pi;
      const spanHeight = 2 * Math.atan(camera.vertical) / pi;
      const left = (center.u - spanWidth / 2 + 1) % 1;
      const firstWidth = Math.min(spanWidth, 1 - left);
      const top = Math.min(1 - spanHeight, Math.max(center.v - spanHeight / 2, 0));
      const drawPart = (sourceLeft, sourceWidth, targetLeft, targetWidth) => {
        context.drawImage(
          source,
          sourceLeft * source.width,
          top * source.height,
          sourceWidth * source.width,
          spanHeight * source.height,
          targetLeft * canvas.width,
          0,
          targetWidth * canvas.width,
          canvas.height,
        );
      };
      drawPart(left, firstWidth, 0, firstWidth / spanWidth);
      if (firstWidth < spanWidth) {
        drawPart(0, spanWidth - firstWidth, firstWidth / spanWidth, 1 - firstWidth / spanWidth);
      }
      if (tear) {
        const { width, height } = canvas;
        buffer.width = width;
        buffer.height = height;
        copy.drawImage(canvas, 0, 0);
        drawOffsetBand(context, buffer, 0.255, 0.06, -tear * 0.44);
        drawOffsetBand(context, buffer, 0.695, 0.075, tear);
      }
    },
    dispose() {},
  };
}

function drawOffsetBand(context, source, top, bandHeight, fraction) {
  const y = Math.round(top * source.height);
  const height = Math.round(bandHeight * source.height);
  const width = source.width;
  const offset = Math.round(fraction * width);
  context.fillStyle = "#241412";
  context.fillRect(0, y, width, height);
  context.drawImage(source, 0, y, width, height, -offset, y, width, height);
}
