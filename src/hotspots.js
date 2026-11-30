// DOM controls follow world positions so the panoramic scene works with touch,
// keyboard navigation and screen readers as well as mouse raycasting.
export function createHotspotLayer(container, THREE, entries, onSelect) {
  const layer = document.createElement("div");
  layer.className = "room-hotspots";
  container.append(layer);
  const names = {
    calendar: "查看日历",
    photo: "查看合照",
    phone: "查看电话",
    door: "查看红门",
  };
  const buttons = entries.map((entry) => {
    const button = document.createElement("button");
    button.className = "room-hotspot";
    button.dataset.roomItem = entry.id;
    button.setAttribute("aria-label", names[entry.id]);
    button.innerHTML = `<i></i><span>${names[entry.id].slice(2)}</span>`;
    button.onpointerdown = (event) => event.stopPropagation();
    button.onpointerup = (event) => event.stopPropagation();
    button.onclick = (event) => {
      event.stopPropagation();
      onSelect(entry);
    };
    layer.append(button);
    return button;
  });
  const projected = new THREE.Vector3(),
    direction = new THREE.Vector3();
  return {
    update(camera) {
      camera.getWorldDirection(direction);
      entries.forEach((entry, i) => {
        const position = entry.position || entry.dot.position;
        const forward =
          position.clone().sub(camera.position).dot(direction) > 0;
        projected.copy(position).project(camera);
        const visible =
          forward &&
          Math.abs(projected.x) < 0.91 &&
          Math.abs(projected.y) < 0.83;
        buttons[i].hidden = !visible;
        if (visible) {
          buttons[i].style.left = `${(projected.x * 0.5 + 0.5) * 100}%`;
          buttons[i].style.top = `${(-projected.y * 0.5 + 0.5) * 100}%`;
        }
      });
    },
    mark(id) {
      const button = buttons[entries.findIndex((e) => e.id === id)];
      button?.classList.add("collected");
    },
    dispose() {
      layer.remove();
    },
  };
}
