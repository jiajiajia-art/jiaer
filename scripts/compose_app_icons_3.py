"""Cut cream bg and compose 2x2 transparent app-icons-3.webp."""
from __future__ import annotations

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SRC = Path(r"C:\Users\admin\.cursor\projects\e\assets\app-icons-rabbit-mail-read-call-chuanxun.jpg")
OUT_DIR = ROOT / "Romance" / "src" / "assets"
OUT_WEBP = OUT_DIR / "app-icons-3.webp"
OUT_PNG = OUT_DIR / "app-icons-3.png"
CANVAS = 1280


def is_bg(c):
    r, g, b, _a = c
    avg = (r + g + b) / 3
    return avg >= 228 and abs(r - g) < 22 and abs(g - b) < 22 and abs(r - b) < 22


def cutout(im):
    im = im.convert("RGBA")
    w, h = im.size
    px = im.load()
    stack = []
    for x in range(w):
        stack.append((x, 0))
        stack.append((x, h - 1))
    for y in range(h):
        stack.append((0, y))
        stack.append((w - 1, y))
    seen = set()
    while stack:
        x, y = stack.pop()
        if (x, y) in seen or not (0 <= x < w and 0 <= y < h):
            continue
        seen.add((x, y))
        if not is_bg(px[x, y]):
            continue
        px[x, y] = (255, 255, 255, 0)
        stack.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])
    for _ in range(2):
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                avg = (r + g + b) / 3
                if avg < 236 or abs(r - g) >= 20:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] == 0:
                        px[x, y] = (255, 255, 255, 0)
                        break
    return im


def tight(tile):
    bb = tile.getbbox()
    return tile.crop(bb) if bb else tile


def fit(tile, box):
    tw, th = tile.size
    scale = min(box / tw, box / th)
    nw = max(1, int(tw * scale))
    nh = max(1, int(th * scale))
    resized = tile.resize((nw, nh), Image.Resampling.LANCZOS)
    out = Image.new("RGBA", (box, box), (0, 0, 0, 0))
    out.paste(resized, ((box - nw) // 2, (box - nh) // 2), resized)
    return out


def main():
    im = cutout(Image.open(SRC))
    w, h = im.size
    px = im.load()
    opaque = [(x, y) for y in range(h) for x in range(w) if px[x, y][3] > 0]
    xs = [p[0] for p in opaque]
    ys = [p[1] for p in opaque]
    minx, maxx, miny, maxy = min(xs), max(xs), min(ys), max(ys)
    content = im.crop((minx, miny, maxx + 1, maxy + 1))
    cw, ch = content.size
    midx, midy = cw // 2, ch // 2
    cells = [
        content.crop((0, 0, midx, midy)),
        content.crop((midx, 0, cw, midy)),
        content.crop((0, midy, midx, ch)),
        content.crop((midx, midy, cw, ch)),
    ]
    tiles = [tight(c) for c in cells]
    for i, t in enumerate(tiles):
        print("tile%s" % i, t.size)

    pad = 48
    gap = 56
    usable = CANVAS - pad * 2
    tile_box = (usable - gap) // 2
    fitted = [fit(t, tile_box) for t in tiles]
    sheet = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    positions = [
        (pad, pad),
        (pad + tile_box + gap, pad),
        (pad, pad + tile_box + gap),
        (pad + tile_box + gap, pad + tile_box + gap),
    ]
    for tile, (x, y) in zip(fitted, positions):
        sheet.paste(tile, (x, y), tile)

    bg_size = CANVAS / tile_box * 100
    xs_pct = [round(x / (CANVAS - tile_box) * 100, 2) for x, _ in positions]
    ys_pct = [round(y / (CANVAS - tile_box) * 100, 2) for _, y in positions]
    print("tile_box", tile_box)
    print("bg_size_pct", round(bg_size, 2))
    print("xs", xs_pct)
    print("ys", ys_pct)

    sheet.save(OUT_PNG, "PNG")
    sheet.save(OUT_WEBP, "WEBP", lossless=True, quality=100)
    buf = OUT_WEBP.read_bytes()
    print("saved", OUT_WEBP.name, "VP8L", b"VP8L" in buf, "VP8X", b"VP8X" in buf)


if __name__ == "__main__":
    main()
