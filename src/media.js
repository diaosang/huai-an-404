export const media = { generated: false, assets: {}, stages: [] };
export const asset = (name, fallback = "") => media.assets[name] || fallback;
const publicBase = import.meta.env.BASE_URL;

export async function loadMedia() {
  try {
    const response = await fetch(`${publicBase}ai/manifest.json`);
    if (!response.ok) return;
    const manifest = await response.json();
    Object.assign(media, manifest);
    if (!media.generated) return;
    const urls = [
      ...Object.values(media.assets),
      ...media.stages.flatMap(Object.values),
    ];
    await Promise.all(
      urls.map(
        (src) =>
          new Promise((resolve) => {
            const image = new Image();
            image.onload = image.onerror = resolve;
            image.src = src;
          }),
      ),
    );
    document.body.classList.add("ai-assets-ready");
    const root = document.documentElement.style;
    root.setProperty("--article-photo", `url("${asset("article")}")`);
    root.setProperty("--scare-photo", `url("${asset("jumpscare")}")`);
    document.querySelectorAll("[data-avatar]").forEach((img) => {
      img.src = asset(img.dataset.avatar, img.src);
    });
  } catch {
    // The bundled temporary game remains playable when the asset pack is absent.
  }
}

export function applyGameMedia(stage) {
  const panel = document.querySelector(".game-modal");
  if (!panel) return;
  panel.dataset.realism = stage;
  if (!media.generated || media.stages.length < 3) return;
  panel.classList.add("has-ai-sprites");
  media.stages.forEach((sprites, i) => {
    for (const [type, url] of Object.entries(sprites)) {
      panel.style.setProperty(`--${type}-${i + 1}`, `url("${url}")`);
    }
  });
}
