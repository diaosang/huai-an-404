import * as THREE from "three";
import { asset, media } from "./media.js";
import { createHotspotLayer } from "./hotspots.js";
import * as fallback from "./room-fallback.js";
let cleanup = () => {};
export function disposeRoom() {
  cleanup();
  cleanup = () => {};
  fallback.disposeRoom();
}

export function enterRoom(container, callbacks) {
  disposeRoom();
  if (!media.generated || !asset("panorama"))
    return fallback.enterRoom(container, callbacks);
  const { onClue, onScare, onDoor } = callbacks;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
  } catch {
    return fallback.enterRoom(container, callbacks);
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    70,
    container.clientWidth / container.clientHeight,
    0.1,
    100,
  );
  const texture = new THREE.TextureLoader().load(asset("panorama"));
  texture.colorSpace = THREE.SRGBColorSpace;
  const geometry = new THREE.SphereGeometry(30, 72, 48);
  geometry.scale(-1, 1, 1);
  const material = new THREE.MeshBasicMaterial({ map: texture });
  const sphere = new THREE.Mesh(geometry, material);
  sphere.rotation.y = -Math.PI / 2;
  scene.add(sphere);
  let yaw = 0,
    pitch = 0,
    down = false,
    lastX = 0,
    lastY = 0,
    paused = false,
    disposed = false,
    raf,
    seconds = 0,
    scared = false;
  const startedAt = performance.now();
  const found = new Set();
  const descriptions = {
    calendar: "日历停在 2008 年 4 月 17 日。红圈旁写着：04:17，等妈妈回家。",
    photo: "合照背面：林晚，八岁。她在 404 室的火灾中失踪，至今未归。",
    phone: "听筒里是一个孩子：妈妈说四点十七分回来。她没有骗我，对吗？",
  };
  const entries = (
    media.panoramaHotspots || [
      { id: "calendar", u: 0.41, v: 0.46 },
      { id: "photo", u: 0.35, v: 0.6 },
      { id: "phone", u: 0.65, v: 0.61 },
      { id: "door", u: 0.5, v: 0.52 },
    ]
  ).map((entry) => ({
    ...entry,
    position: new THREE.Vector3(
      -Math.sin(entry.u * Math.PI * 2) * Math.sin(entry.v * Math.PI) * 10,
      Math.cos(entry.v * Math.PI) * 10,
      Math.cos(entry.u * Math.PI * 2) * Math.sin(entry.v * Math.PI) * 10,
    ),
  }));
  function select(entry) {
    if (paused || document.querySelector(".door-puzzle,.evidence-panel"))
      return;
    if (entry.id === "door") {
      onDoor(found.size);
      return;
    }
    found.add(entry.id);
    hotspots.mark(entry.id);
    onClue(found.size, descriptions[entry.id]);
    const panel = document.createElement("div");
    panel.className = "evidence-panel";
    panel.innerHTML = `<button class="puzzle-close" aria-label="收起线索">×</button><img src="${asset(entry.id === "photo" ? "family" : entry.id === "phone" ? "telephone" : "calendar")}" alt="${descriptions[entry.id]}"><p>${descriptions[entry.id]}</p>`;
    container.parentElement.append(panel);
    panel.querySelector("button").onclick = () => {
      panel.remove();
      if (found.size === 2 && !scared) {
        scared = true;
        setTimeout(() => {
          if (!disposed && !paused) onScare();
        }, 900);
      }
    };
  }
  const hotspots = createHotspotLayer(container, THREE, entries, select);
  const downHandler = (e) => {
    if (paused) return;
    down = true;
    lastX = e.clientX;
    lastY = e.clientY;
    container.setPointerCapture?.(e.pointerId);
  };
  const moveHandler = (e) => {
    if (
      !down ||
      paused ||
      document.querySelector(".door-puzzle,.evidence-panel")
    )
      return;
    yaw -= (e.clientX - lastX) * 0.004;
    pitch = Math.max(-1.1, Math.min(1.1, pitch - (e.clientY - lastY) * 0.003));
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const upHandler = () => {
    down = false;
  };
  const keyHandler = (e) => {
    if (
      paused ||
      e.target.matches("input,textarea") ||
      document.querySelector(".door-puzzle,.evidence-panel")
    )
      return;
    if (e.key === "ArrowLeft" || e.key === "a") yaw += 0.15;
    if (e.key === "ArrowRight" || e.key === "d") yaw -= 0.15;
    if (e.key === "ArrowUp" || e.key === "w")
      pitch = Math.min(1.1, pitch + 0.1);
    if (e.key === "ArrowDown" || e.key === "s")
      pitch = Math.max(-1.1, pitch - 0.1);
  };
  const pauseHandler = (e) => {
    paused = e.detail;
  };
  container.addEventListener("pointerdown", downHandler);
  container.addEventListener("pointermove", moveHandler);
  container.addEventListener("pointerup", upHandler);
  container.addEventListener("pointercancel", upHandler);
  document.addEventListener("keydown", keyHandler);
  document.addEventListener("game-pause", pauseHandler);
  const observer = new ResizeObserver(() => {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  });
  observer.observe(container);
  const timer = setInterval(() => {
    if (paused) return;
    seconds++;
    const el = document.querySelector("#call-duration");
    if (el)
      el.textContent = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  }, 1000);
  function render() {
    if (disposed) return;
    raf = requestAnimationFrame(render);
    if (paused) return;
    camera.rotation.order = "YXZ";
    const elapsed = (performance.now() - startedAt) / 1000;
    camera.rotation.y = yaw + Math.sin(elapsed * 0.58) * 0.015;
    camera.rotation.x = pitch + Math.sin(elapsed * 0.41) * 0.006;
    camera.rotation.z = Math.sin(elapsed * 0.33) * 0.003;
    renderer.render(scene, camera);
    hotspots.update(camera);
  }
  render();
  cleanup = () => {
    disposed = true;
    cancelAnimationFrame(raf);
    clearInterval(timer);
    observer.disconnect();
    hotspots.dispose();
    container.parentElement.querySelector(".evidence-panel")?.remove();
    container.removeEventListener("pointerdown", downHandler);
    container.removeEventListener("pointermove", moveHandler);
    container.removeEventListener("pointerup", upHandler);
    container.removeEventListener("pointercancel", upHandler);
    document.removeEventListener("keydown", keyHandler);
    document.removeEventListener("game-pause", pauseHandler);
    geometry.dispose();
    material.dispose();
    texture.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
