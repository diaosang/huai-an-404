"""Import generated images. Never calls an API. Usage: python tools/prepare_assets.py"""
from pathlib import Path
from collections import deque
import json
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'public' / 'ai'
required = ['portraits.png', 'room-panorama.png', 'jumpscare.png', 'game-cartoon.png',
            'game-transitional.png', 'game-realistic.png', 'family.png', 'calendar.png', 'telephone.png']
missing = [name for name in required if not (SOURCE / name).is_file()]
if missing:
    raise SystemExit('Missing generated images: ' + ', '.join(missing))

def save(image, name):
    image.save(SOURCE / name, 'WEBP', quality=91, method=6)
    return '/ai/' + name

def remove_black_edges(image):
    """Only remove near-black pixels connected to edges, preserving eyes/fur."""
    image = image.convert('RGBA')
    pix = image.load()
    w, h = image.size
    queue = deque([(x, 0) for x in range(w)] + [(x, h-1) for x in range(w)] +
                  [(0, y) for y in range(h)] + [(w-1, y) for y in range(h)])
    seen = set()
    while queue:
        x, y = queue.popleft()
        if (x, y) in seen or not (0 <= x < w and 0 <= y < h):
            continue
        seen.add((x, y))
        r, g, b, a = pix[x, y]
        if max(r, g, b) <= 38:
            pix[x, y] = (r, g, b, 0)
            queue.extend(((x-1, y), (x+1, y), (x, y-1), (x, y+1)))
    return image

assets = {}
portraits = Image.open(SOURCE / 'portraits.png').convert('RGB')
w, h = portraits.size
for index, name in enumerate(['alan', 'stranger', 'chen', 'mom', 'self', 'article']):
    x, y = index % 3, index // 3
    cell = portraits.crop((x*w//3, y*h//2, (x+1)*w//3, (y+1)*h//2))
    assets[name] = save(cell, name + '.webp')
for source, name in [('room-panorama.png', 'panorama'), ('jumpscare.png', 'jumpscare'),
                     ('family.png', 'family'), ('calendar.png', 'calendar'), ('telephone.png', 'telephone')]:
    image = Image.open(SOURCE / source).convert('RGB')
    assets[name] = save(image, name + '.webp')
stages = []
for index, source in enumerate(['game-cartoon.png', 'game-transitional.png', 'game-realistic.png'], 1):
    image = Image.open(SOURCE / source).convert('RGB')
    w, h = image.size
    stage = {}
    for kind, x, y in [('mole', 0, 0), ('ghost', 1, 0), ('hole', 0, 1), ('ground', 1, 1)]:
        cell = image.crop((x*w//2, y*h//2, (x+1)*w//2, (y+1)*h//2))
        if kind in ('mole', 'ghost', 'hole'):
            cell = remove_black_edges(cell)
        stage[kind] = save(cell, f'{kind}-{index}.webp')
    stages.append(stage)
(SOURCE / 'manifest.json').write_text(json.dumps({
    'generated': True, 'generator': 'OpenAI gpt-image-2 CLI', 'assets': assets, 'stages': stages,
    'panoramaHotspots': [
        {'id':'calendar','u':.41,'v':.46}, {'id':'photo','u':.35,'v':.60},
        {'id':'phone','u':.65,'v':.61}, {'id':'door','u':.50,'v':.52}
    ]
}, ensure_ascii=False, indent=2), encoding='utf-8')
print('Imported 11 photographs and 12 progressive game textures. Review hotspot coordinates after generation.')
