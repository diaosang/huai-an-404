import { createPanoramaView, panoramaPoint } from "./room-projection.js";

const fullTurn = 2 * Math.PI;
const idleDelay = 5000;
const scareDuration = 1050;
const rearAngle = 0.83 * Math.PI;
const door = { left: 0.444, right: 0.555, top: 0.335, bottom: 0.745 };
const stainLevels = [0, 2800, 7300, 13800, 21800];
const tearIntervals = [0, 0, 4200, 3000, 2100];
const handheldFrameInterval = 1000 / 18;
const movementKeys = {
  ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0],
  ArrowUp: [0, 1], w: [0, 1], ArrowDown: [0, -1], s: [0, -1],
};

export function roomPhotoMarkup(url, bloodUrl = "", crowdUrl = "") {
  return `<div class="room-photo-frame" tabindex="0" role="group" aria-label="404 室，可拖动或使用方向键环顾房间">
    <canvas aria-hidden="true"></canvas>
    <button type="button" class="room-door-access" aria-label="查看红门" hidden></button>
    <img class="room-panorama-source" src="${url}" alt="" hidden>
    ${bloodUrl ? `<img class="room-stains-source" src="${bloodUrl}" alt="" hidden>` : ""}
    ${crowdUrl ? `<img class="room-crowd-source" src="${crowdUrl}" alt="" hidden>` : ""}
  </div>`;
}

export function bindRoomPhoto(
  frame,
  { onDoor, onScare, onKnock, isPaused = () => false, state = { seenScares: new Set(), bloodTime: 0 } },
) {
  const panorama = frame.querySelector(".room-panorama-source");
  const blood = frame.querySelector(".room-stains-source");
  const crowd = frame.querySelector(".room-crowd-source");
  const accessibleDoor = frame.querySelector(".room-door-access");
  const layer = document.createElement("canvas");
  const paint = layer.getContext("2d");
  const view = createPanoramaView(frame.querySelector("canvas"));
  const removeListeners = [];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const camera = { yaw: 0, pitch: 0, aspect: 1, vertical: 1 };
  const renderedCamera = { ...camera };
  let pointer;
  let previousTime;
  let idleTime = 0;
  let scareTime = 0;
  let animation;
  let visibleBlood = -1;
  let bloodReady = false;
  let crowdReady = false;
  let previousTear = 0;
  let previousSwayTime = 0;
  let ready = false;
  let needsDraw = true;

  function roomPoint(x, y) {
    return panoramaPoint(renderedCamera, x, y, view.perspective);
  }

  function listen(target, event, callback) {
    target.addEventListener(event, callback);
    removeListeners.push(() => target.removeEventListener(event, callback));
  }

  function pointsToDoor({ u, v }) {
    return u >= door.left && u <= door.right && v >= door.top && v <= door.bottom;
  }

  function openDoor() {
    if (scareTime || isPaused()) return;
    onKnock?.();
    onDoor?.();
  }

  function turn(horizontal, vertical) {
    const nextYaw = (camera.yaw + horizontal + 3 * Math.PI) % fullTurn - Math.PI;
    const crossedRear = Math.abs(camera.yaw + horizontal) >= rearAngle;
    const approachingRear = Math.abs(camera.yaw) < rearAngle;
    camera.yaw = crossedRear && approachingRear && Math.abs(nextYaw) < rearAngle &&
      !state.seenScares.has("behind")
      ? Math.sign(horizontal) * rearAngle
      : nextYaw;
    camera.pitch = Math.min(0.86, Math.max(-0.86, camera.pitch + vertical));
    idleTime = 0;
    needsDraw = true;
    if (Math.abs(camera.yaw) >= rearAngle && triggerScare("behind")) {
      // Hold the rear wall in view when a single swipe crosses it.
      pointer = undefined;
    }
  }

  function triggerScare(kind) {
    if (scareTime || state.seenScares.has(kind)) return false;
    state.seenScares.add(kind);
    scareTime = scareDuration;
    idleTime = 0;
    onScare?.(kind);
    return true;
  }

  function load() {
    if (ready || !panorama.naturalWidth) return;
    layer.width = panorama.naturalWidth;
    layer.height = panorama.naturalHeight;
    ready = true;
  }

  listen(panorama, "load", load);
  load();

  listen(frame, "pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || isPaused() || scareTime || !ready) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    frame.setPointerCapture(event.pointerId);
    frame.focus({ preventScroll: true });
  });
  listen(frame, "pointermove", (event) => {
    if (pointer?.id !== event.pointerId || isPaused() || scareTime) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (!pointer.moved && Math.hypot(dx, dy) < 5) return;
    Object.assign(pointer, { x: event.clientX, y: event.clientY, moved: true });
    const speed = 5.5 / frame.clientWidth;
    turn(-dx * speed, dy * speed);
  });
  listen(frame, "pointerup", (event) => {
    if (pointer?.id !== event.pointerId) return;
    const wasTap = !pointer.moved;
    pointer = undefined;
    if (!wasTap) return;
    const bounds = frame.getBoundingClientRect();
    const x = 2 * (event.clientX - bounds.left) / bounds.width - 1;
    const y = 1 - 2 * (event.clientY - bounds.top) / bounds.height;
    if (pointsToDoor(roomPoint(x, y))) openDoor();
  });
  function clearPointer() {
    pointer = undefined;
  }
  listen(frame, "pointercancel", clearPointer);
  listen(frame, "lostpointercapture", clearPointer);
  listen(frame, "keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || isPaused() || scareTime || !ready) return;
    const direction = movementKeys[event.key] ?? movementKeys[event.key.toLowerCase()];
    if (direction) {
      event.preventDefault();
      turn(direction[0] * 0.18, direction[1] * 0.13);
    } else if (event.key === "Enter" && event.target === frame && pointsToDoor(roomPoint(0, 0))) {
      event.preventDefault();
      openDoor();
    }
  });
  listen(accessibleDoor, "click", openDoor);
  listen(document, "visibilitychange", () => {
    previousTime = undefined;
    pointer = undefined;
  });
  frame.focus({ preventScroll: true });

  function drawRoom(now) {
    if (!frame.isConnected) return;
    animation = requestAnimationFrame(drawRoom);
    const elapsed = previousTime === undefined ? 0 : Math.min(80, now - previousTime);
    previousTime = now;
    if (!ready) return;

    const running = !document.hidden && !isPaused();
    if (running) {
      state.bloodTime += elapsed;
      if (scareTime > 0) scareTime = Math.max(0, scareTime - elapsed);
      else {
        idleTime += elapsed;
        if (idleTime >= idleDelay) triggerScare("idle");
      }
    }

    const progress = state.bloodTime + state.seenScares.size * 3300;
    let bloodLevel = stainLevels.length - 1;
    while (progress < stainLevels[bloodLevel]) bloodLevel--;
    const hasStains = Boolean(blood?.naturalWidth);
    const hasCrowd = Boolean(crowd?.naturalWidth);
    if (bloodLevel !== visibleBlood || bloodReady !== hasStains || crowdReady !== hasCrowd) {
      visibleBlood = bloodLevel;
      bloodReady = hasStains;
      crowdReady = hasCrowd;
      paintRoom(paint, panorama, hasStains ? blood : null, hasCrowd ? crowd : null, bloodLevel);
      frame.dataset.bloodLevel = String(bloodLevel);
      view.setTexture(layer);
      needsDraw = true;
    }

    const width = frame.clientWidth;
    const height = frame.clientHeight;
    const aspect = width / Math.max(height, 1);
    if (!width || !height) return;
    camera.aspect = aspect;
    camera.vertical = Math.min(1.36, 0.8 / aspect);
    const resized = view.resize(width, height);
    const interval = tearIntervals[bloodLevel];
    const tear = interval && running && !reducedMotion.matches && progress % interval < 190
      ? (Math.floor(progress / interval) % 2 ? 1 : -1) * (0.025 + bloodLevel * 0.013)
      : 0;
    const handheld = running && view.perspective && !pointer && !scareTime && !reducedMotion.matches;
    const swayTime = handheld ? state.bloodTime : 0;
    const swayChanged = swayTime ? swayTime - previousSwayTime >= handheldFrameInterval : previousSwayTime !== 0;
    if (needsDraw || resized || tear !== previousTear || swayChanged) {
      const swing = Math.min(1, swayTime / 600) * (1 + bloodLevel * 0.12);
      renderedCamera.yaw = camera.yaw + swing * (Math.sin(swayTime / 775) * 0.010 + Math.sin(swayTime / 362) * 0.003);
      renderedCamera.pitch = camera.pitch + swing * (Math.sin(swayTime / 992) * 0.007 + Math.sin(swayTime / 427) * 0.002);
      renderedCamera.aspect = camera.aspect;
      renderedCamera.vertical = camera.vertical;
      view.draw(renderedCamera, tear);
      accessibleDoor.hidden = !pointsToDoor(roomPoint(0, 0));
      frame.classList.toggle("room-signal-break", Boolean(tear));
      needsDraw = false;
      previousTear = tear;
      previousSwayTime = swayTime;
    }
  }
  animation = requestAnimationFrame(drawRoom);
  return () => {
    removeListeners.forEach((remove) => remove());
    cancelAnimationFrame(animation);
    view.dispose();
  };
}

const stainSpots = [
  { u: 0.533, v: 0.60, size: 0.06, rotation: 0.22, after: 1 },
  { u: 0.575, v: 0.56, size: 0.09, rotation: -0.13, after: 2 },
  { u: 0.391, v: 0.62, size: 0.10, rotation: -0.65, after: 2 },
  { u: 0.233, v: 0.55, size: 0.13, rotation: 0.10, after: 3 },
  { u: 0.718, v: 0.56, size: 0.11, rotation: 0.18, after: 3 },
  { u: 0.831, v: 0.75, size: 0.14, rotation: -1.65, after: 4 },
  { u: 0.117, v: 0.62, size: 0.14, rotation: 0.53, after: 4 },
  { u: 0.003, v: 0.55, size: 0.12, rotation: -0.27, after: 4 },
];

function paintRoom(paint, panorama, blood, crowd, level) {
  const { width, height } = paint.canvas;
  paint.clearRect(0, 0, width, height);
  paint.drawImage(panorama, 0, 0, width, height);
  if (blood) {
    for (const stain of stainSpots) {
      if (level < stain.after) continue;
      const radius = width * stain.size / 2;
      const addStain = (u) => {
        paint.save();
        paint.translate(u * width, stain.v * height);
        paint.rotate(stain.rotation);
        paint.globalCompositeOperation = "multiply";
        paint.globalAlpha = Math.min(0.96, 0.57 + (level - stain.after) * 0.18);
        paint.drawImage(blood, -radius, -radius, radius * 2, radius * 2);
        paint.restore();
      };
      addStain(stain.u);
      if (stain.u < stain.size) addStain(stain.u + 1);
    }
  }
  if (crowd) paintCrowd(paint, crowd, level);
  paintDoorWords(paint, level);
}

const crowdSpots = [
  { u: 0.030, feet: 0.71, width: 0.082, after: 1, flip: true, crop: [0.31, 0, 0.60, 1] },
  { u: 0.22, feet: 0.74, width: 0.128, after: 2 },
  { u: 0.79, feet: 0.75, width: 0.148, after: 2, flip: true },
  { u: 0.93, feet: 0.76, width: 0.111, after: 3, crop: [0.28, 0, 0.72, 1] },
  { u: 0.36, feet: 0.77, width: 0.154, after: 3, flip: true },
  { u: 0.634, feet: 0.79, width: 0.15, after: 3 },
  { u: 0.115, feet: 0.87, width: 0.185, after: 4 },
  { u: 0.34, feet: 0.91, width: 0.197, after: 4 },
  { u: 0.665, feet: 0.92, width: 0.216, after: 4, flip: true },
  { u: 0.887, feet: 0.89, width: 0.181, after: 4, flip: true },
  { u: 0.386, feet: 0.91, width: 0.093, after: 4, crop: [0.0, 0.2, 0.35, 0.80] },
  { u: 0.611, feet: 0.91, width: 0.092, after: 4, flip: true, crop: [0.4, 0.16, 0.36, 0.84] },
];

function paintCrowd(paint, crowd, level) {
  const { width, height } = paint.canvas;
  for (const figure of crowdSpots) {
    if (level < figure.after) continue;
    const group = figure.crop ? cropCrowd(crowd, figure.crop) : crowd;
    const sourceWidth = group.naturalWidth || group.width;
    const sourceHeight = group.naturalHeight || group.height;
    const targetWidth = width * figure.width;
    const targetHeight = targetWidth * sourceHeight / sourceWidth;
    const x = width * figure.u - targetWidth / 2;
    const y = height * figure.feet - targetHeight;
    const drawGroup = (left) => {
      const alpha = figure.after === 4 ? 1 : [0, 0.64, 0.77, 0.89, 0.97][level];
      paint.save();
      paint.translate(left + targetWidth * 0.5, y + targetHeight * 0.975);
      paint.scale(1, 0.13);
      const shadowRadius = targetWidth * 0.55;
      const shadow = paint.createRadialGradient(0, 0, 0, 0, 0, shadowRadius);
      shadow.addColorStop(0, "rgba(18, 10, 7, .72)");
      shadow.addColorStop(1, "rgba(18, 10, 7, 0)");
      paint.globalAlpha = alpha;
      paint.fillStyle = shadow;
      paint.fillRect(-shadowRadius, -shadowRadius, shadowRadius * 2, shadowRadius * 2);
      paint.restore();
      paint.save();
      paint.globalAlpha = alpha;
      paint.translate(left + (figure.flip ? targetWidth : 0), y);
      paint.scale(figure.flip ? -1 : 1, 1);
      paint.filter = figure.after === 4
        ? "brightness(.88) saturate(.88)"
        : "brightness(.78) saturate(.74)";
      paint.drawImage(group, 0, 0, targetWidth, targetHeight);
      paint.restore();
    };
    drawGroup(x);
    if (x < 0) drawGroup(x + width);
    if (x + targetWidth > width) drawGroup(x - width);
  }
}

function cropCrowd(crowd, [left, top, width, height]) {
  const slice = document.createElement("canvas");
  slice.width = Math.round(crowd.naturalWidth * width);
  slice.height = Math.round(crowd.naturalHeight * height);
  const paint = slice.getContext("2d");
  paint.drawImage(crowd, crowd.naturalWidth * left, crowd.naturalHeight * top,
    slice.width, slice.height, 0, 0, slice.width, slice.height);
  const edges = paint.createLinearGradient(0, 0, slice.width, 0);
  edges.addColorStop(0, left > 0 ? "transparent" : "#000");
  edges.addColorStop(0.13, "#000");
  edges.addColorStop(0.87, "#000");
  edges.addColorStop(1, left + width < 0.999 ? "transparent" : "#000");
  paint.globalCompositeOperation = "destination-in";
  paint.fillStyle = edges;
  paint.fillRect(0, 0, slice.width, slice.height);
  return slice;
}

function paintDoorWords(paint, level) {
  const { width, height } = paint.canvas;
  const lettering = ["我想出去，", "我想出去"];
  const tilts = [-0.14, 0.09, -0.06, 0.15, -0.03, 0.06, -0.12, 0.09, -0.05];
  const size = width * 0.017;
  paint.save();
  paint.font = `bold ${size}px "KaiTi", "STKaiti", "Kaiti SC", "SimSun", serif`;
  paint.textBaseline = "middle";
  paint.strokeStyle = "#3c0c0a";
  paint.lineWidth = size * 0.055;
  paint.lineJoin = "round";
  paint.fillStyle = level > 1 ? "#bb3d2e" : "#a9372c";
  for (const [row, line] of lettering.entries()) {
    for (const [index, character] of [...line].entries()) {
      const mark = row * 5 + index;
      paint.save();
      paint.translate(width * 0.462 + size * index * 0.98, height * (0.47 + row * 0.055) + size * tilts[mark]);
      paint.rotate(tilts[mark]);
      paint.strokeText(character, 0, 0);
      paint.fillText(character, 0, 0);
      if (character !== "，") {
        const drip = size * (0.19 + level * 0.05 + Math.abs(tilts[mark]));
        paint.globalAlpha = 0.72;
        paint.beginPath();
        paint.ellipse(size * (0.33 + tilts[mark]), size * 0.26, size * 0.031, drip, 0, 0, fullTurn);
        paint.fill();
      }
      paint.restore();
    }
  }
  paint.restore();
}
