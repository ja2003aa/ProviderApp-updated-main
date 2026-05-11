#!/usr/bin/env python3
"""
Rebuild the LEFT column of banner-beauty-app-ar.png (same 1536x1024):
- App icon on top (uses assets/icon.png)
- New headline + underline + new subtitle
- Remove bottom category icons (they live in the rebuilt left strip)

Preserves the right side (tilted phone) unchanged.
"""
from __future__ import annotations

import sys
from pathlib import Path

_ROOT = Path(__file__).resolve().parents[1]
_DEPS = Path(__file__).resolve().parent / "banner_deps"
if _DEPS.is_dir():
    sys.path.insert(0, str(_DEPS))

import arabic_reshaper
from bidi.algorithm import get_display
from PIL import Image, ImageDraw, ImageFont, ImageFilter

BANNER_SRC = Path(
    "/Users/janaalgurshi/.cursor/projects/"
    "Users-janaalgurshi-Downloads-ProviderApp-updated-main/assets/banner-beauty-app-ar.png"
)
ICON_SRC = _ROOT / "assets" / "icon.png"
# Also write copy into project assets for convenience
BANNER_DST_PROJECT = _ROOT / "assets" / "banner-beauty-app-ar.png"

SPLIT_X = 888  # keep phone mockup intact (from column edge analysis)

TITLE = "احجزي خدمات الجمال بسهولة"
SUBTITLE = "تجربة سهلة وسريعة لحجز مواعيد خبيرات التجميل"

ACCENT = (155, 134, 189)
BG_TOP = (248, 245, 252)
BG_BOTTOM = (255, 255, 255)
TITLE_RGB = (88, 68, 118)
SUBTITLE_RGB = (118, 102, 142)

_FONT = Path("/System/Library/Fonts/SFArabicRounded.ttf")
_FONT_FALLBACK = Path("/System/Library/Fonts/SFArabic.ttf")


def font_path() -> Path:
    return _FONT if _FONT.is_file() else _FONT_FALLBACK


def shape_ar(text: str) -> str:
    return get_display(arabic_reshaper.reshape(text))


def left_background(w: int, h: int) -> Image.Image:
    img = Image.new("RGB", (w, h))
    d = ImageDraw.Draw(img)
    for y in range(h):
        t = y / max(h - 1, 1)
        r = int((1 - t) * BG_TOP[0] + t * BG_BOTTOM[0])
        g = int((1 - t) * BG_TOP[1] + t * BG_BOTTOM[1])
        b = int((1 - t) * BG_TOP[2] + t * BG_BOTTOM[2])
        d.rectangle([0, y, w, y + 1], fill=(r, g, b))
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    dr = ImageDraw.Draw(layer)
    dr.ellipse((-int(w * 0.45), -int(h * 0.12), int(w * 0.75), int(h * 0.55)), fill=(*ACCENT, 40))
    dr.ellipse((int(w * 0.15), int(h * 0.55), int(w * 1.05), int(h * 1.15)), fill=(*ACCENT, 28))
    layer = layer.filter(ImageFilter.GaussianBlur(max(24, min(w, h) // 28)))
    base = img.convert("RGBA")
    out = Image.alpha_composite(base, layer).convert("RGB")
    return out


def draw_title_line(img: Image.Image, cx: int, title_bottom_y: int, title_w: int, content_w: int) -> None:
    d = ImageDraw.Draw(img)
    line_w = min(int(content_w * 0.62), max(title_w + int(content_w * 0.08), int(content_w * 0.42)))
    y = title_bottom_y + int(img.height * 0.018)
    x1, x2 = cx - line_w // 2, cx + line_w // 2
    stroke = max(2, img.width // 520)
    d.line((x1, y, x2, y), fill=ACCENT, width=stroke)
    r = max(4, img.width // 420)
    d.ellipse((x1 - r, y - r, x1 + r, y + r), fill=ACCENT)


def wrap_lines(
    draw: ImageDraw.ImageDraw,
    font: ImageFont.FreeTypeFont,
    text: str,
    max_w: int,
) -> list[str]:
    words = text.split()
    lines: list[str] = []
    cur: list[str] = []
    for w in words:
        trial = " ".join(cur + [w]) if cur else w
        bb = draw.textbbox((0, 0), shape_ar(trial), font=font)
        if bb[2] - bb[0] <= max_w:
            cur.append(w)
        else:
            if cur:
                lines.append(" ".join(cur))
            cur = [w]
    if cur:
        lines.append(" ".join(cur))
    return lines


def fit_title_font(
    draw: ImageDraw.ImageDraw,
    fp: Path,
    text: str,
    max_w: int,
    max_h: int,
) -> ImageFont.FreeTypeFont:
    shaped = shape_ar(text)
    for size in range(86, 28, -2):
        f = ImageFont.truetype(str(fp), size)
        bb = draw.textbbox((0, 0), shaped, font=f)
        if bb[2] - bb[0] <= max_w and bb[3] - bb[1] <= max_h:
            return f
    return ImageFont.truetype(str(fp), 28)


def pick_subtitle_font(
    draw: ImageDraw.ImageDraw,
    fp: Path,
    text: str,
    max_w: int,
    max_h: int,
) -> tuple[ImageFont.FreeTypeFont, list[str]]:
    for size in range(44, 22, -1):
        f = ImageFont.truetype(str(fp), size)
        lines = wrap_lines(draw, f, text, max_w)
        lh = int(size * 1.36)
        if lines and len(lines) * lh <= max_h:
            return f, lines
    f = ImageFont.truetype(str(fp), 22)
    return f, wrap_lines(draw, f, text, max_w)


def rounded_icon_badge(icon: Image.Image, size: int) -> Image.Image:
    icon = icon.convert("RGBA").resize((size, size), Image.Resampling.LANCZOS)
    mask = Image.new("L", (size, size), 0)
    md = ImageDraw.Draw(mask)
    rad = int(size * 0.22)
    md.rounded_rectangle((0, 0, size, size), radius=rad, fill=255)

    pad = 22
    canvas = Image.new("RGBA", (size + pad * 2, size + pad * 2), (0, 0, 0, 0))
    sh = Image.new("RGBA", (size + pad * 2, size + pad * 2), (0, 0, 0, 0))
    shd = ImageDraw.Draw(sh)
    shd.rounded_rectangle(
        (pad + 3, pad + 5, pad + size + 3, pad + size + 5),
        radius=rad,
        fill=(55, 40, 90, 110),
    )
    sh = sh.filter(ImageFilter.GaussianBlur(10))
    canvas.alpha_composite(sh)
    tile = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    tile.paste(icon, (0, 0), mask)
    ring = ImageDraw.Draw(tile)
    ring.rounded_rectangle(
        (0, 0, size - 1, size - 1),
        radius=rad,
        outline=(255, 255, 255, 210),
        width=max(2, size // 30),
    )
    canvas.alpha_composite(tile, (pad, pad))
    return canvas


def main() -> None:
    fp = font_path()
    if not BANNER_SRC.is_file():
        print(f"Missing banner: {BANNER_SRC}", file=sys.stderr)
        sys.exit(1)
    if not ICON_SRC.is_file():
        print(f"Missing icon: {ICON_SRC}", file=sys.stderr)
        sys.exit(1)

    base = Image.open(BANNER_SRC).convert("RGB")
    w, h = base.size
    split = min(SPLIT_X, w - 2)
    right = base.crop((split, 0, w, h))

    lw = split
    left = left_background(lw, h)
    draw = ImageDraw.Draw(left)

    margin_x = int(lw * 0.085)
    content_w = lw - 2 * margin_x
    cx = lw // 2

    icon_raw = Image.open(ICON_SRC)
    icon_size = min(132, int(lw * 0.26))
    badge = rounded_icon_badge(icon_raw, icon_size)
    bw, bh = badge.size
    bx = (lw - bw) // 2
    by = int(h * 0.055)
    left.paste(badge, (bx, by), badge)

    y0 = by + bh + int(h * 0.035)
    title_max_h = int(h * 0.22)
    title_font = fit_title_font(draw, fp, TITLE, content_w, title_max_h)
    st = shape_ar(TITLE)
    tb = draw.textbbox((0, 0), st, font=title_font)
    tw, th = tb[2] - tb[0], tb[3] - tb[1]
    tx = cx - tw // 2 - tb[0]
    ty = y0 - tb[1]
    draw.text((tx, ty), st, font=title_font, fill=TITLE_RGB)
    title_bottom = ty + tb[3]
    draw_title_line(left, cx, title_bottom, tw, content_w)

    sub_y = title_bottom + int(h * 0.055)
    sub_max_h = h - sub_y - int(h * 0.08)
    sub_font, sub_lines = pick_subtitle_font(draw, fp, SUBTITLE, content_w, sub_max_h)
    lh = int(getattr(sub_font, "size", 26) * 1.36)
    for i, line in enumerate(sub_lines):
        sl = shape_ar(line)
        bb = draw.textbbox((0, 0), sl, font=sub_font)
        ltw = bb[2] - bb[0]
        lx = cx - ltw // 2 - bb[0]
        ly = sub_y + i * lh - bb[1]
        draw.text((lx, ly), sl, font=sub_font, fill=SUBTITLE_RGB)

    out = Image.new("RGB", (w, h))
    out.paste(left, (0, 0))
    out.paste(right, (split, 0))

    out.save(BANNER_SRC, format="PNG")
    BANNER_DST_PROJECT.parent.mkdir(parents=True, exist_ok=True)
    out.save(BANNER_DST_PROJECT, format="PNG")
    print(BANNER_SRC)
    print(BANNER_DST_PROJECT)


if __name__ == "__main__":
    main()
