import * as THREE from "three";
import { createHotspotLayer } from "./hotspots.js";
let cleanup = () => {};
export function disposeRoom() {
  cleanup();
  cleanup = () => {};
}
export function enterRoom(container, { onClue, onScare, onDoor }) {
  disposeRoom();
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
  } catch {
    container.innerHTML =
      '<div class="webgl-fallback"><h2>当前设备无法开启 3D 场景</h2><p>请开启浏览器硬件加速，再接通电话。</p></div>';
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  container.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#10150d");
  scene.fog = new THREE.FogExp2("#10150d", 0.047);
  const camera = new THREE.PerspectiveCamera(
    68,
    container.clientWidth / container.clientHeight,
    0.08,
    40,
  );
  camera.position.set(0, 1.65, 2.8);
  let yaw = 0,
    pitch = -0.035;
  const targets = [],
    resources = [],
    found = new Set();
  let raf,
    disposed = false,
    paused = false,
    seconds = 0,
    scared = false;
  function texture(type) {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext("2d");
    ctx.fillStyle =
      type === "floor" ? "#4e4635" : type === "door" ? "#493125" : "#737568";
    ctx.fillRect(0, 0, 512, 512);
    let seed = type.length * 109;
    function rand() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }
    for (let i = 0; i < 22000; i++) {
      const g = 40 + rand() * 100;
      ctx.fillStyle = `rgba(${g},${g},${g * 0.85},${rand() * 0.17})`;
      ctx.fillRect(rand() * 512, rand() * 512, rand() * 6 + 1, rand() * 4 + 1);
    }
    if (type === "wall") {
      ctx.fillStyle = "#384a35";
      ctx.fillRect(0, 310, 512, 202);
      ctx.fillStyle = "#263326";
      ctx.fillRect(0, 305, 512, 5);
      for (let i = 0; i < 55; i++) {
        let x = rand() * 512,
          y = rand() * 480;
        ctx.strokeStyle = "#343b2938";
        ctx.lineWidth = rand() * 2 + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + rand() * 35 - 20, y + 20 + rand() * 80);
        ctx.lineTo(x + rand() * 40 - 20, y + 60 + rand() * 70);
        ctx.stroke();
      }
      for (let i = 0; i < 500; i++) {
        ctx.fillStyle = "#202a1740";
        ctx.beginPath();
        ctx.ellipse(
          rand() * 512,
          512 - rand() * 190,
          rand() * 14,
          rand() * 10,
          0,
          0,
          7,
        );
        ctx.fill();
      }
    } else if (type === "floor") {
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = "#211d17";
        ctx.fillRect(0, i * 64, 512, 2);
        ctx.fillRect((i % 2) * 180 + 70, i * 64, 2, 64);
      }
      for (let i = 0; i < 300; i++) {
        ctx.strokeStyle = "#9a896420";
        let y = rand() * 512;
        ctx.beginPath();
        ctx.moveTo(rand() * 512, y);
        ctx.lineTo(rand() * 512, y + rand() * 3);
        ctx.stroke();
      }
    } else {
      for (let i = 0; i < 350; i++) {
        ctx.fillStyle = "#171d0d20";
        ctx.fillRect(rand() * 512, 0, rand() * 3, 512);
      }
      ctx.strokeStyle = "#1a170e";
      ctx.lineWidth = 12;
      ctx.strokeRect(55, 35, 402, 180);
      ctx.strokeRect(55, 270, 402, 205);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    resources.push(t);
    return t;
  }
  const walltex = texture("wall"),
    floortex = texture("floor"),
    doortex = texture("door");
  floortex.repeat.set(3, 3);
  const wallmat = new THREE.MeshStandardMaterial({
      map: walltex,
      roughness: 1,
      color: "#a1a488",
    }),
    floorMat = new THREE.MeshStandardMaterial({
      map: floortex,
      roughness: 0.94,
    }),
    wood = new THREE.MeshStandardMaterial({ color: "#30291c", roughness: 0.9 }),
    metal = new THREE.MeshStandardMaterial({
      color: "#333729",
      roughness: 0.65,
      metalness: 0.45,
    });
  function box(w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    return m;
  }
  box(8, 0.15, 10, floorMat, 0, -0.08, 0);
  box(
    8,
    0.14,
    10,
    new THREE.MeshStandardMaterial({ color: "#44483b", roughness: 1 }),
    0,
    3.3,
    0,
  );
  box(8, 3.3, 0.15, wallmat, 0, 1.65, -5);
  box(0.15, 3.3, 10, wallmat, -4, 1.65, 0);
  box(0.15, 3.3, 10, wallmat, 4, 1.65, 0);
  box(8, 3.3, 0.15, wallmat, 0, 1.65, 5);
  const skirting = new THREE.MeshStandardMaterial({
    color: "#25291c",
    roughness: 1,
  });
  for (const x of [-3.89, 3.89]) box(0.08, 0.13, 10, skirting, x, 0.065, 0);
  box(8, 0.13, 0.08, skirting, 0, 0.065, -4.89);
  scene.add(new THREE.AmbientLight("#a1ae83", 0.38));
  const bulb = new THREE.PointLight("#d6ba75", 14, 12, 1.6);
  bulb.position.set(0, 2.86, -1.9);
  bulb.castShadow = true;
  bulb.shadow.mapSize.set(1024, 1024);
  scene.add(bulb);
  const fill = new THREE.PointLight("#596e5c", 4, 10, 1.5);
  fill.position.set(2.7, 1.8, 2);
  scene.add(fill);
  const flashlight = new THREE.SpotLight("#c9d1a3", 6, 13, 0.5, 0.8, 1.5);
  scene.add(flashlight, flashlight.target);
  const lamp = new THREE.Mesh(
    new THREE.ConeGeometry(0.32, 0.14, 32, 1, true),
    metal,
  );
  lamp.position.set(0, 2.96, -1.9);
  scene.add(lamp);
  box(0.018, 0.32, 0.018, metal, 0, 3.15, -1.9);
  const glowing = new THREE.MeshBasicMaterial({ color: "#dad4a1" });
  const lightball = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 12, 12),
    glowing,
  );
  lightball.position.set(0, 2.86, -1.9);
  scene.add(lightball);
  // A narrow red door, inherited apartment furniture, and damp green dado walls.
  const door = box(
    1.35,
    2.65,
    0.13,
    new THREE.MeshStandardMaterial({
      map: doortex,
      color: "#9a7860",
      roughness: 1,
    }),
    0.45,
    1.325,
    -4.86,
  );
  for (const x of [-0.29, 1.19]) box(0.12, 2.8, 0.2, wood, x, 1.4, -4.75);
  box(1.6, 0.13, 0.2, wood, 0.45, 2.77, -4.75);
  box(
    0.07,
    0.07,
    0.13,
    new THREE.MeshStandardMaterial({
      color: "#947e42",
      metalness: 0.8,
      roughness: 0.35,
    }),
    0.95,
    1.25,
    -4.7,
  );
  function label(
    text,
    w = 512,
    h = 256,
    bg = "#c5bfa1",
    fg = "#4d4d38",
    size = 80,
  ) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${size}px "Microsoft YaHei",serif`;
    text
      .split("\n")
      .forEach((l, i, a) =>
        ctx.fillText(l, w / 2, h / 2 + (i - (a.length - 1) / 2) * size * 1.5),
      );
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    resources.push(t);
    return new THREE.MeshBasicMaterial({ map: t });
  }
  box(
    0.46,
    0.19,
    0.02,
    label("404", 256, 128, "#423d2d", "#c1b98a", 75),
    0.45,
    2.45,
    -4.77,
  );
  const paper = box(
    0.36,
    0.72,
    0.015,
    label("平\n安", 256, 512, "#956b42", "#312b1e", 95),
    1.48,
    1.9,
    -4.75,
  );
  paper.rotation.z = -0.06;
  box(1.9, 0.13, 0.72, wood, -2.05, 0.85, -3.5);
  for (const x of [-2.82, -1.28])
    for (const z of [-3.76, -3.24]) box(0.08, 0.83, 0.08, wood, x, 0.42, z);
  box(1.55, 0.22, 0.57, wood, -2.05, 0.68, -3.5);
  box(0.35, 0.045, 0.04, metal, -2.05, 0.7, -3.19);
  box(1.5, 0.12, 0.68, wood, 2.3, 0.62, -2.85);
  for (const x of [1.67, 2.93])
    for (const z of [-3.1, -2.6]) box(0.08, 0.6, 0.08, wood, x, 0.3, z);
  box(1.4, 0.75, 0.12, wood, 2.3, 1, -3.12);
  box(0.12, 0.8, 0.12, wood, 1.6, 0.8, -2.85);
  box(0.12, 0.8, 0.12, wood, 3, 0.8, -2.85);
  // Left window: moonlight, four bars, dusty opaque panes.
  const windowMat = new THREE.MeshStandardMaterial({
    color: "#75816d",
    emissive: "#364838",
    emissiveIntensity: 0.2,
    roughness: 0.7,
  });
  box(0.08, 1.55, 2.2, wood, -3.86, 2, -1.7);
  box(0.09, 1.3, 1.95, windowMat, -3.8, 2, -1.7);
  for (let z = -2.5; z < -0.8; z += 0.4)
    box(0.08, 1.4, 0.035, metal, -3.73, 2, z);
  box(0.08, 0.035, 2, metal, -3.72, 2, -1.7);
  // Dust-covered mirror behind the visitor rewards looking around.
  box(1.05, 1.5, 0.1, wood, 2.6, 1.85, 4.82);
  box(
    0.9,
    1.35,
    0.03,
    new THREE.MeshStandardMaterial({
      color: "#4f5c47",
      metalness: 0.7,
      roughness: 0.38,
    }),
    2.6,
    1.85,
    4.75,
  );
  // Calendar is a textured, readable physical object, not an overlay.
  const calmat = label(
    "2008 年 4 月\n17\n四点十七分 · 回家",
    512,
    640,
    "#bab79f",
    "#414833",
    57,
  );
  box(0.82, 1.05, 0.04, calmat, -1.9, 1.95, -4.81);
  const calring = new THREE.Mesh(
    new THREE.RingGeometry(0.15, 0.165, 48),
    new THREE.MeshBasicMaterial({ color: "#8c4938", side: THREE.DoubleSide }),
  );
  calring.position.set(-1.9, 1.95, -4.777);
  scene.add(calring);
  // The final family photograph is faded, with one empty chair.
  const photo = box(0.55, 0.43, 0.05, wood, -2.05, 1.16, -3.5);
  const photoCanvas = document.createElement("canvas");
  photoCanvas.width = 400;
  photoCanvas.height = 300;
  const pc = photoCanvas.getContext("2d");
  pc.fillStyle = "#6e745c";
  pc.fillRect(0, 0, 400, 300);
  pc.fillStyle = "#404d37";
  pc.fillRect(0, 190, 400, 110);
  for (const [x, h] of [
    [125, 95],
    [250, 65],
  ]) {
    pc.fillStyle = "#3d4533";
    pc.fillRect(x - 27, 130, 54, 120);
    pc.fillStyle = "#adac8c";
    pc.beginPath();
    pc.ellipse(x, 120 - h / 5, 24, 35, 0, 0, 7);
    pc.fill();
    pc.fillStyle = "#222c1b";
    pc.fillRect(x - 25, 76 - h / 5, 50, 19);
  }
  pc.fillStyle = "#c1bfa0";
  pc.font = "14px serif";
  pc.fillText("妈妈说，四点十七分回来。", 45, 280);
  const phototex = new THREE.CanvasTexture(photoCanvas);
  phototex.colorSpace = THREE.SRGBColorSpace;
  resources.push(phototex);
  box(
    0.49,
    0.36,
    0.015,
    new THREE.MeshBasicMaterial({ map: phototex }),
    -2.05,
    1.16,
    -3.465,
  );
  // Bakelite telephone and a severed cloth cable.
  const phoneMat = new THREE.MeshStandardMaterial({
    color: "#171d13",
    roughness: 0.5,
  });
  const phone = box(0.52, 0.11, 0.33, phoneMat, 2.3, 0.75, -2.83);
  const receiver = box(0.6, 0.08, 0.13, phoneMat, 2.3, 0.86, -2.85);
  for (const x of [2.08, 2.52]) box(0.14, 0.12, 0.18, phoneMat, x, 0.82, -2.85);
  const dial = new THREE.Mesh(
    new THREE.TorusGeometry(0.09, 0.015, 8, 24),
    metal,
  );
  dial.rotation.x = -Math.PI / 2;
  dial.position.set(2.3, 0.815, -2.73);
  scene.add(dial);
  const points = [];
  for (let i = 0; i < 90; i++)
    points.push(
      new THREE.Vector3(
        2.6 + 0.04 * Math.sin(i * 0.8),
        0.78 - i * 0.006,
        -2.85 + 0.04 * Math.cos(i * 0.8),
      ),
    );
  scene.add(
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color: "#151a0e" }),
    ),
  );
  const motesGeometry = new THREE.BufferGeometry(),
    motes = new Float32Array(120 * 3);
  for (let i = 0; i < motes.length; i += 3) {
    motes[i] = (Math.random() - 0.5) * 7;
    motes[i + 1] = Math.random() * 3;
    motes[i + 2] = (Math.random() - 0.5) * 9;
  }
  motesGeometry.setAttribute("position", new THREE.BufferAttribute(motes, 3));
  const dust = new THREE.Points(
    motesGeometry,
    new THREE.PointsMaterial({
      color: "#c0b581",
      size: 0.012,
      transparent: true,
      opacity: 0.35,
    }),
  );
  scene.add(dust);
  function hotspot(obj, id, description) {
    const light = new THREE.PointLight("#c2a56d", 0.3, 1.8, 2);
    light.position.copy(obj.position).add(new THREE.Vector3(0, 0.15, 0.4));
    scene.add(light);
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 12, 8),
      new THREE.MeshBasicMaterial({ color: "#d5c689" }),
    );
    dot.position.copy(obj.position).add(new THREE.Vector3(0, 0.1, 0.32));
    scene.add(dot);
    targets.push({ obj, id, description, dot, light });
  }
  hotspot(
    scene.children.find((o) => o.material === calmat),
    "calendar",
    "日历停在 2008 年 4 月 17 日。红圈旁写着：04:17，等妈妈回家。",
  );
  hotspot(
    photo,
    "photo",
    "合照背面：林晚，八岁。她在 404 室的火灾中失踪，至今未归。",
  );
  hotspot(
    phone,
    "phone",
    "听筒里是一个孩子：妈妈说四点十七分回来。她没有骗我，对吗？",
  );
  hotspot(door, "door", "门牌上的 404 像是后来钉上去的，门缝里有一阵很轻的风。");
  // Larger invisible hit areas keep clues usable on a touch screen.
  targets.forEach((t) => {
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(t.id === "door" ? 0.75 : 0.48, 12, 8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.copy(t.obj.position);
    scene.add(hit);
    t.hit = hit;
  });
  function selectTarget(t) {
    if (paused || document.querySelector(".door-puzzle,.evidence-panel"))
      return;
    if (t.id === "door") {
      onDoor(found.size);
      return;
    }
    found.add(t.id);
    t.dot.material.color.set("#7a8f59");
    t.light.intensity = 0.08;
    hotspotLayer.mark(t.id);
    onClue(found.size, t.description);
    if (found.size === 2 && !scared) {
      scared = true;
      setTimeout(() => {
        if (!disposed && !paused) onScare();
      }, 1800);
    }
  }
  const hotspotLayer = createHotspotLayer(
    container,
    THREE,
    targets,
    selectTarget,
  );
  const raycaster = new THREE.Raycaster(),
    pointer = new THREE.Vector2();
  let down = false,
    lastX = 0,
    lastY = 0,
    travel = 0,
    startX = 0,
    startY = 0;
  const downHandler = (e) => {
    down = true;
    lastX = startX = e.clientX;
    lastY = startY = e.clientY;
    travel = 0;
    container.setPointerCapture?.(e.pointerId);
  };
  const moveHandler = (e) => {
    if (!down || paused) return;
    const dx = e.clientX - lastX,
      dy = e.clientY - lastY;
    travel += Math.abs(dx) + Math.abs(dy);
    yaw -= dx * 0.004;
    pitch = Math.max(-0.85, Math.min(0.85, pitch - dy * 0.003));
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const upHandler = (e) => {
    down = false;
    if (paused || travel > 10) return;
    const rect = container.getBoundingClientRect();
    pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(targets.map((t) => t.hit));
    if (hits.length) {
      const t = targets.find((t) => t.hit === hits[0].object);
      selectTarget(t);
    }
  };
  const keyHandler = (e) => {
    if (paused || e.target.matches("input,textarea")) return;
    if (e.key === "ArrowLeft" || e.key === "a") yaw += 0.15;
    if (e.key === "ArrowRight" || e.key === "d") yaw -= 0.15;
    if (e.key === "ArrowUp" || e.key === "w")
      pitch = Math.min(0.85, pitch + 0.1);
    if (e.key === "ArrowDown" || e.key === "s")
      pitch = Math.max(-0.85, pitch - 0.1);
  };
  container.addEventListener("pointerdown", downHandler);
  container.addEventListener("pointermove", moveHandler);
  container.addEventListener("pointerup", upHandler);
  container.addEventListener("pointercancel", () => {
    down = false;
  });
  document.addEventListener("keydown", keyHandler);
  const pauseHandler = (e) => {
    paused = e.detail;
  };
  document.addEventListener("game-pause", pauseHandler);
  const obs = new ResizeObserver(() => {
    if (!disposed) {
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    }
  });
  obs.observe(container);
  const timer = setInterval(() => {
    if (paused) return;
    seconds++;
    const el = document.querySelector("#call-duration");
    if (el)
      el.textContent = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  }, 1000);
  const start = performance.now();
  function animate() {
    if (disposed) return;
    raf = requestAnimationFrame(animate);
    if (paused) return;
    const t = (performance.now() - start) / 1000;
    camera.rotation.order = "YXZ";
    camera.rotation.y = yaw + Math.sin(t * 0.58) * 0.018;
    camera.rotation.x = pitch + Math.sin(t * 0.41) * 0.007;
    camera.rotation.z = Math.sin(t * 0.33) * 0.004;
    camera.position.y = 1.65 + Math.sin(t * 0.6) * 0.008;
    flashlight.position.copy(camera.position);
    flashlight.target.position
      .set(0, 0, -1)
      .applyQuaternion(camera.quaternion)
      .add(camera.position);
    bulb.intensity =
      13.5 + Math.sin(t * 17) * 0.6 + (Math.sin(t * 0.7) > 0.97 ? -8 : 0);
    targets.forEach((x, i) => {
      x.dot.scale.setScalar(1 + Math.sin(t * 2 + i) * 0.22);
    });
    dust.rotation.y = t * 0.006;
    renderer.render(scene, camera);
    hotspotLayer.update(camera);
  }
  animate();
  cleanup = () => {
    disposed = true;
    cancelAnimationFrame(raf);
    clearInterval(timer);
    obs.disconnect();
    hotspotLayer.dispose();
    container.removeEventListener("pointerdown", downHandler);
    container.removeEventListener("pointermove", moveHandler);
    container.removeEventListener("pointerup", upHandler);
    document.removeEventListener("keydown", keyHandler);
    document.removeEventListener("game-pause", pauseHandler);
    scene.traverse((o) => {
      o.geometry?.dispose();
      if (o.material) {
        for (const m of Array.isArray(o.material) ? o.material : [o.material])
          m.dispose();
      }
    });
    resources.forEach((t) => t.dispose());
    renderer.dispose();
    renderer.domElement.remove();
  };
}
