import { createPanoramaView, panoramaPoint } from "./room-projection.js";

const fullTurn = 2 * Math.PI;
const idleDelay = 5000;
const scareDuration = 1050;
const rearAngle = 0.83 * Math.PI;
const door = { left: 0.444, right: 0.555, top: 0.335, bottom: 0.745 };
const stainLevels = [0, 2800, 7300, 13800, 21800];
const tearIntervals = [0, 0, 4200, 3000, 2100];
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
  const events = new AbortController();
  const listen = { signal: events.signal };
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const camera = { yaw: 0, pitch: 0, aspect: 1, vertical: 1 };
  let pointer;
  let previousTime;
  let idleTime = 0;
  let scareTime = 0;
  let animation;
  let visibleBlood = -1;
  let bloodReady = false;
  let crowdReady = false;
  let previousTear = 0;
  let ready = false;
  let needsDraw = true;

  function roomPoint(x, y) {
    return panoramaPoint(camera, x, y, view.perspective);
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

  panorama.addEventListener("load", load, listen);
  load();

  frame.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || isPaused() || scareTime || !ready) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    frame.setPointerCapture(event.pointerId);
    frame.focus({ preventScroll: true });
  }, listen);
  frame.addEventListener("pointermove", (event) => {
    if (pointer?.id !== event.pointerId || isPaused() || scareTime) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (!pointer.moved && Math.hypot(dx, dy) < 5) return;
    Object.assign(pointer, { x: event.clientX, y: event.clientY, moved: true });
    const speed = 5.5 / frame.clientWidth;
    turn(-dx * speed, dy * speed);
  }, listen);
  frame.addEventListener("pointerup", (event) => {
    if (pointer?.id !== event.pointerId) return;
    const wasTap = !pointer.moved;
    pointer = undefined;
    if (!wasTap) return;
    const bounds = frame.getBoundingClientRect();
    const x = 2 * (event.clientX - bounds.left) / bounds.width - 1;
    const y = 1 - 2 * (event.clientY - bounds.top) / bounds.height;
    if (pointsToDoor(roomPoint(x, y))) openDoor();
  }, listen);
  frame.addEventListener("lostpointercapture", () => { pointer = undefined; }, listen);
  frame.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || isPaused() || scareTime || !ready) return;
    const direction = movementKeys[event.key] ?? movementKeys[event.key.toLowerCase()];
    if (direction) {
      event.preventDefault();
      turn(direction[0] * 0.18, direction[1] * 0.13);
    } else if (event.key === "Enter" && event.target === frame && pointsToDoor(roomPoint(0, 0))) {
      event.preventDefault();
      openDoor();
    }
  }, listen);
  accessibleDoor.addEventListener("click", openDoor, listen);
  document.addEventListener("visibilitychange", () => {
    previousTime = undefined;
    pointer = undefined;
  }, listen);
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
    const bloodLevel = stainLevels.findLastIndex((time) => progress >= time);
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
    if (needsDraw || resized || tear !== previousTear) {
      view.draw(camera, tear);
      accessibleDoor.hidden = !pointsToDoor(roomPoint(0, 0));
      needsDraw = false;
      previousTear = tear;
    }
  }
  animation = requestAnimationFrame(drawRoom);
  return () => {
    events.abort();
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
  { u: 0.030, feet: 0.71, width: 0.123, after: 1, flip: true },
  { u: 0.22, feet: 0.74, width: 0.128, after: 2 },
  { u: 0.79, feet: 0.75, width: 0.148, after: 2, flip: true },
  { u: 0.93, feet: 0.76, width: 0.124, after: 3 },
  { u: 0.36, feet: 0.77, width: 0.154, after: 3, flip: true },
  { u: 0.634, feet: 0.79, width: 0.15, after: 3 },
  { u: 0.115, feet: 0.87, width: 0.185, after: 4 },
  { u: 0.34, feet: 0.91, width: 0.197, after: 4 },
  { u: 0.665, feet: 0.92, width: 0.216, after: 4, flip: true },
  { u: 0.887, feet: 0.89, width: 0.181, after: 4, flip: true },
  { u: 0.386, feet: 0.91, width: 0.093, after: 4, crop: [0.0, 0.2, 0.35, 0.80] },
  { u: 0.611, feet: 0.91, width: 0.092, after: 4, flip: true, crop: [0.64, 0.2, 0.36, 0.80] },
];

function paintCrowd(paint, crowd, level) {
  const { width, height } = paint.canvas;
  for (const figure of crowdSpots) {
    if (level < figure.after) continue;
    const [cropX, cropY, cropWidth, cropHeight] = figure.crop ?? [0, 0, 1, 1];
    const sourceWidth = crowd.naturalWidth * cropWidth;
    const sourceHeight = crowd.naturalHeight * cropHeight;
    const targetWidth = width * figure.width;
    const targetHeight = targetWidth * sourceHeight / sourceWidth;
    const x = width * figure.u - targetWidth / 2;
    const y = height * figure.feet - targetHeight;
    const drawGroup = (left) => {
      paint.save();
      paint.globalAlpha = figure.after === 4 ? 0.94 : [0, 0.38, 0.58, 0.74, 0.88][level];
      paint.translate(left + (figure.flip ? targetWidth : 0), y);
      paint.scale(figure.flip ? -1 : 1, 1);
      paint.drawImage(
        crowd, crowd.naturalWidth * cropX, crowd.naturalHeight * cropY, sourceWidth, sourceHeight,
        0, 0, targetWidth, targetHeight,
      );
      paint.restore();
    };
    drawGroup(x);
    if (x < 0) drawGroup(x + width);
    if (x + targetWidth > width) drawGroup(x - width);
  }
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
  paint.lineWidth = size * 0.065;
  paint.lineJoin = "round";
  paint.fillStyle = level > 1 ? "#c64438" : "#ad3930";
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
