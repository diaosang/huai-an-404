const details = [
  { id: "calendar", label: "查看墙上的日历", x: 20, y: 43, width: 16, height: 17 },
  { id: "photo", label: "查看柜上的合照", x: 21, y: 63, width: 17, height: 13 },
  { id: "telephone", label: "查看桌上的电话", x: 88, y: 63, width: 21, height: 13 },
  { id: "door", label: "查看红门", x: 50, y: 56, width: 37, height: 57 },
];

export function roomPhotoMarkup(url) {
  return `<div class="room-photo-frame">
    <div class="room-photo-picture">
      <img src="${url}" alt="404 室。红门左边挂着日历，柜上摆着合照，右边桌上是一部老电话。" draggable="false">
      ${details.map(({ id, label, x, y, width, height }) =>
        `<button type="button" class="room-photo-target" data-room-detail="${id}" aria-label="${label}" style="--x:${x}%;--y:${y}%;--w:${width}%;--h:${height}%"></button>`,
      ).join("")}
    </div>
    <button type="button" class="room-photo-return" aria-label="返回房间全景" hidden></button>
  </div>`;
}

export function bindRoomPhoto(frame, { onInspect, onScare, onFinish }) {
  const picture = frame.querySelector(".room-photo-picture");
  const back = frame.querySelector(".room-photo-return");
  const targets = [...frame.querySelectorAll("[data-room-detail]")];
  const examined = new Set();
  let selected;
  let selectedButton;
  let scared = false;

  targets.forEach((button, index) => {
    button.addEventListener("click", (event) => {
      if (selected) return;
      selected = details[index];
      selectedButton = event.detail === 0 ? button : null;
      const scale = selected.id === "door" ? 1.65 : 2.6;
      const shift = (percent) => Math.max(1 - scale, Math.min(0, 0.5 - percent * scale / 100)) * 100;
      picture.style.setProperty("--zoom", scale);
      picture.style.setProperty("--shift-x", `${shift(selected.x)}%`);
      picture.style.setProperty("--shift-y", `${shift(selected.y)}%`);
      frame.classList.add("is-inspecting");
      back.hidden = false;
      if (selectedButton) back.focus({ preventScroll: true });
      targets.forEach((target) => { target.disabled = true; });
      examined.add(selected.id);
      onInspect(selected.id);
    });
  });
  back.addEventListener("click", () => {
    if (!selected) return;
    const finished = examined.size === details.length;
    selected = undefined;
    frame.classList.remove("is-inspecting");
    back.hidden = true;
    targets.forEach((target) => { target.disabled = false; });
    if (selectedButton) selectedButton.focus({ preventScroll: true });
    if (finished) onFinish();
    else if (examined.size >= 2 && !scared) {
      scared = true;
      onScare();
    }
  });
}
