const publicBase = import.meta.env.BASE_URL;

export const media = { generated: false, assets: {}, stages: [], status: "" };

document.documentElement.style.setProperty(
  "--fallback-ghost",
  `url("${publicBase}ai/ghost-woman-fallback.jpg")`,
);

function resolveMediaUrl(value) {
  if (!value || /^(data:|blob:|https?:)/i.test(value)) return value;
  if (value.startsWith(publicBase)) return value;
  if (value.startsWith("/")) return `${publicBase}${value.slice(1)}`;
  return value;
}

export const asset = (name, fallback = "") =>
  resolveMediaUrl(media.assets[name]) || fallback;

export async function loadMedia() {
  document.body.dataset.assetMode = "fallback";
  try {
    const response = await fetch(`${publicBase}ai/manifest.json`);
    if (!response.ok) return;
    const manifest = await response.json();
    Object.assign(media, manifest);
    media.assets = Object.fromEntries(
      Object.entries(media.assets || {}).map(([name, url]) => [
        name,
        resolveMediaUrl(url),
      ]),
    );
    media.stages = (media.stages || []).map((stage) =>
      Object.fromEntries(
        Object.entries(stage).map(([name, url]) => [name, resolveMediaUrl(url)]),
      ),
    );
    document.body.dataset.assetMode = media.generated ? "ai" : "fallback";
    document.body.dataset.assetStatus = media.status || "";
    if (!media.generated) {
      document.documentElement.style.setProperty(
        "--article-photo",
        `url("${publicBase}avatars/chen.jpg")`,
      );
      document.documentElement.style.setProperty(
        "--scare-photo",
        `url("${publicBase}ai/ghost-woman-fallback.jpg")`,
      );
    }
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
    document.body.dataset.assetStatus = "manifest unavailable";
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
