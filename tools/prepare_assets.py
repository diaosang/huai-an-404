"""Prepare generated photographs and sprite sheets for the static site."""
import argparse
from collections import deque
import json
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps

OUTPUT = Path(__file__).resolve().parents[1] / "public" / "ai"
PORTRAIT_KEYS = ("alan", "stranger", "chen", "mom", "self", "article")
SCENES = (("room-view", "roomPhoto"), ("jumpscare", "jumpscare"))
GAME_SHEETS = ("game-cartoon", "game-transitional", "game-realistic")
SPRITE_KEYS = ("mole", "ghost", "hole", "ground")
NARRATIVE_PHOTOS = (
    ("lin-wan", "stranger", "stranger", (192, 192), 87),
    ("jumpscare-behind", "jumpscareBehind", "jumpscare-behind", (1024, 1536), 90),
    ("jumpscare-idle", "jumpscareIdle", "jumpscare-idle", (1024, 1536), 90),
    ("room-panorama", "roomPanorama", "room-panorama", (2048, 1024), 88),
    ("blood-stains", "bloodStains", "blood-stains", (1280, 1280), 90),
    ("jumpscare-behind-v2", "jumpscareBehindV2", "jumpscare-behind-v2", (1024, 1536), 92),
    ("jumpscare-idle-v2", "jumpscareIdleV2", "jumpscare-idle-v2", (1024, 1536), 92),
    ("room-crowd", "roomCrowd", "room-crowd", (1536, 1024), 92),
)


def save(image, filename, size, quality):
    image.thumbnail(size, Image.Resampling.LANCZOS)
    image.save(OUTPUT / filename, "WEBP", quality=quality, method=6)
    return "/ai/" + filename


def cell(sheet, index, columns, rows):
    x, y = index % columns, index // columns
    width, height = sheet.size
    return sheet.crop((
        x * width // columns, y * height // rows,
        (x + 1) * width // columns, (y + 1) * height // rows,
    ))


def cutout(image, kind):
    """Remove the connected studio background while retaining dark subject detail."""
    image = image.convert("RGBA")
    pixels = image.load()
    width, height = image.size
    start_edges = [(x, 0) for x in range(width)]
    if kind != "hole":
        start_edges += [(0, y) for y in range(height)]
        start_edges += [(width - 1, y) for y in range(height)]
        start_edges += [(x, height - 1) for x in range(width)]
    pending = deque(start_edges)
    visited = bytearray(width * height)
    while pending:
        x, y = pending.popleft()
        if not (0 <= x < width and 0 <= y < height):
            continue
        index = y * width + x
        if visited[index]:
            continue
        visited[index] = 1
        red, green, blue, _ = pixels[x, y]
        if max(red, green, blue) < 16:
            pixels[x, y] = (0, 0, 0, 0)
            pending.extend(((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)))

    bounds = image.getbbox()
    if bounds:
        image = image.crop(bounds)
    if kind == "hole" and image.width < width - 20:
        return image
    if kind != "hole":
        return image

    # The photographic sheets frame the mound tightly at the sides.
    make_rounded_rim = Image.new("L", image.size, 0)
    ImageDraw.Draw(make_rounded_rim).ellipse(
        (-image.width * 0.03, 0, image.width * 1.03, image.height * 1.17),
        fill=255,
    )
    alpha = image.getchannel("A")
    alpha.paste(0, mask=make_rounded_rim.point(lambda value: 255 - value))
    image.putalpha(alpha)
    return image


def stain_alpha(image):
    image = image.convert("RGBA")
    if image.getchannel("A").getextrema()[0] < 255:
        return image

    red, green, blue, _ = image.split()
    darkest = ImageChops.darker(ImageChops.darker(red, green), blue)
    image.putalpha(darkest.point(lambda value: max(0, min(255, (245 - value) * 7))))
    return image


def correct_room_number(panorama, room_photo):
    """Transfer the readable 404 from the portrait photo to the panorama's plate."""
    width, height = panorama.size
    left, top, right, bottom = (
        round(width * 870 / 1774),
        round(height * 362 / 887),
        round(width * 901 / 1774),
        round(height * 376 / 887),
    )
    size = (right - left, bottom - top)
    plate = panorama.crop((left, top, right, bottom))
    clean_plate = plate.filter(ImageFilter.GaussianBlur(5 * width / 1774))
    feather = Image.new("L", size)
    ImageDraw.Draw(feather).rounded_rectangle(
        (1, 1, size[0] - 2, size[1] - 2), radius=3, fill=255,
    )
    panorama.paste(clean_plate, (left, top), feather.filter(ImageFilter.GaussianBlur(1)))
    digits = room_photo.crop((500, 587, 546, 605)).convert("L")
    ink = ImageOps.invert(digits).point(lambda value: max(0, min(205, (value - 146) * 3)))
    ink = ink.resize((round(width * 25 / 1774), round(height * 10 / 887)), Image.Resampling.LANCZOS)
    panorama.paste("#38231a", (left + (size[0] - ink.width) // 2, top + (size[1] - ink.height) // 2,
                               left + (size[0] - ink.width) // 2 + ink.width,
                               top + (size[1] - ink.height) // 2 + ink.height), ink)
    return panorama


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, default=OUTPUT)
    source = parser.parse_args().source_dir
    required = ("portraits", *(name for name, _ in SCENES), *GAME_SHEETS)
    missing = [f"{name}.png" for name in required if not (source / f"{name}.png").is_file()]
    if missing:
        parser.error("Missing source images: " + ", ".join(missing))

    assets = {}
    with Image.open(source / "portraits.png") as sheet:
        for index, key in enumerate(PORTRAIT_KEYS):
            size = (512, 512) if key == "article" else (192, 192)
            assets[key] = save(cell(sheet, index, 3, 2), key + ".webp", size, 86)
    for name, key in SCENES:
        with Image.open(source / f"{name}.png") as image:
            assets[key] = save(image, name + ".webp", (960, 1440), 87)
    for source_name, key, output_name, size, quality in NARRATIVE_PHOTOS:
        path = source / f"{source_name}.png"
        if path.is_file():
            with Image.open(path) as image:
                if key == "bloodStains":
                    photo = stain_alpha(image)
                elif key == "roomCrowd":
                    photo = image.convert("RGBA")
                else:
                    photo = image.convert("RGB")
                if key == "roomPanorama":
                    with Image.open(source / "room-view.png") as room_photo:
                        photo = correct_room_number(photo, room_photo)
                assets[key] = save(photo, f"{output_name}.webp", size, quality)

    stages = []
    for stage_number, name in enumerate(GAME_SHEETS, 1):
        stage = {}
        with Image.open(source / f"{name}.png") as sheet:
            for index, key in enumerate(SPRITE_KEYS):
                region = cell(sheet, index, 2, 2)
                size = (540, 540) if key == "ground" else (300, 300)
                if key != "ground":
                    region = cutout(region, key)
                stage[key] = save(region, f"{key}-{stage_number}.webp", size, 87)
        stages.append(stage)

    manifest = {"generated": True, "generator": "OpenAI gpt-image-2", "assets": assets, "stages": stages}
    (OUTPUT / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Prepared {len(assets)} photos and {len(stages) * len(SPRITE_KEYS)} game textures.")


if __name__ == "__main__":
    main()
