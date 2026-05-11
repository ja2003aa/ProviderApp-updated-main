#!/usr/bin/env python3
"""Render a horizontal promo banner with the app home screenshot and Arabic copy."""

from __future__ import annotations

import argparse
import os
import sys

import arabic_reshaper
from bidi.algorithm import get_display
from PIL import Image, ImageDraw, ImageFilter, ImageFont

# Brand-adjacent palette (lavender + soft blue from the app UI)
LAVENDER = (155, 132, 212)
LAVENDER_SOFT = (245, 240, 255)
BLUE_ACCENT = (110, 168, 235)
WHITE = (255, 255, 255)


def ar_display(text: str) -> str:
    return get_display(arabic_reshaper.reshape(text))


def linear_gradient(size: tuple[int, int], top: tuple[int, int, int], bottom: tuple[int, int, int]) -> Image.Image:
    w, h = size
    img = Image.new("RGB", (w, h))
    px = img.load()
    for y in range(h):
        t = y / max(h - 1, 1)
        r = int(top[0] * (1 - t) + bottom[0] * t)
        g = int(top[1] * (1 - t) + bottom[1] * t)
        b = int(top[2] * (1 - t) + bottom[2] * t)
        for x in range(w):
            px[x, y] = (r, g, b)
    return img


def rounded_mask(size: tuple[int, int], radius: int) -> Image.Image:
    w, h = size
    m = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle((0, 0, w, h), radius=radius, fill=255)
    return m


def drop_shadow(im: Image.Image, offset: tuple[int, int], blur: int, color: tuple[int, int, int, int]) -> Image.Image:
    w, h = im.size
    shadow = Image.new("RGBA", (w + blur * 4, h + blur * 4), (0, 0, 0, 0))
    alpha = im.split()[-1] if im.mode == "RGBA" else None
    base = Image.new("RGBA", im.size, color)
    if alpha:
        base.putalpha(alpha)
    shadow.paste(base, (blur * 2, blur * 2), base)
    shadow = shadow.filter(ImageFilter.GaussianBlur(blur))
    canvas = Image.new("RGBA", (w + abs(offset[0]) + blur * 3, h + abs(offset[1]) + blur * 3), (0, 0, 0, 0))
    canvas.paste(shadow, (max(0, offset[0]), max(0, offset[1])), shadow)
    return canvas


def main() -> int:
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    default_in = os.path.join(root, "assets", "app-home-screenshot.png")
    default_out = os.path.join(root, "assets", "banner_promo_home_ar.png")

    ap = argparse.ArgumentParser()
    ap.add_argument("--in", dest="inp", default=default_in, help="Screenshot PNG path")
    ap.add_argument("--out", default=default_out, help="Output banner path")
    ap.add_argument("--width", type=int, default=1920)
    ap.add_argument("--height", type=int, default=900)
    args = ap.parse_args()

    if not os.path.isfile(args.inp):
        print(f"Missing input: {args.inp}", file=sys.stderr)
        return 1

    font_dir = os.path.join(
        root,
        "node_modules",
        "@expo-google-fonts",
        "noto-naskh-arabic",
        "700Bold",
        "NotoNaskhArabic_700Bold.ttf",
    )
    font_reg = os.path.join(
        root,
        "node_modules",
        "@expo-google-fonts",
        "noto-naskh-arabic",
        "500Medium",
        "NotoNaskhArabic_500Medium.ttf",
    )
    if not os.path.isfile(font_dir):
        print(f"Missing font: {font_dir}", file=sys.stderr)
        return 1

    W, H = args.width, args.height
    base = linear_gradient((W, H), (255, 255, 255), LAVENDER_SOFT)
    art = Image.new("RGBA", (W, H), (0, 0, 0, 0))

    # Decorative soft circles
    for cx, cy, r, a in [
        (W - 120, 140, 280, 35),
        (180, H - 100, 220, 28),
        (W // 2, H + 40, 320, 22),
    ]:
        overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        od = ImageDraw.Draw(overlay)
        fill = (*LAVENDER, a)
        od.ellipse((cx - r, cy - r, cx + r, cy + r), fill=fill)
        art = Image.alpha_composite(art, overlay)

    # Accent bar (RTL-friendly: on the right)
    bar = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    bd = ImageDraw.Draw(bar)
    bd.rounded_rectangle((W - 28, 80, W - 12, H - 80), radius=8, fill=(*BLUE_ACCENT, 200))
    art = Image.alpha_composite(art, bar)

    shot = Image.open(args.inp).convert("RGBA")
    target_h = int(H * 0.78)
    scale = target_h / shot.height
    nw = int(shot.width * scale)
    nh = int(shot.height * scale)
    shot = shot.resize((nw, nh), Image.Resampling.LANCZOS)
    radius = 36
    mask = rounded_mask((nw, nh), radius)
    phone = Image.new("RGBA", (nw, nh), (0, 0, 0, 0))
    phone.paste(shot, (0, 0), mask)

    shadow_layer = drop_shadow(phone, (12, 18), 22, (40, 30, 70, 110))
    px = int(W * 0.06)
    py = (H - nh) // 2
    sx = px - 24
    sy = py - 16
    art.paste(shadow_layer, (sx, sy), shadow_layer)
    art.paste(phone, (px, py), phone)

    font_title = ImageFont.truetype(font_dir, 64)
    font_sub = ImageFont.truetype(font_reg, 38)
    font_small = ImageFont.truetype(font_reg, 30)

    lines_title = [ar_display("احجزي موعدكِ بسهولة")]
    lines_sub = [
        ar_display("خبيرات الشعر والمكياج والسبا"),
        ar_display("في منطقتك — منزل أو استديو"),
    ]
    lines_small = [ar_display("بحث · فئات · تقييمات · واجهة عربية واضحة")]

    text_x = W - 72
    y = int(H * 0.22)

    canvas = Image.alpha_composite(base.convert("RGBA"), art)
    tdraw = ImageDraw.Draw(canvas)

    def line_h(d: ImageDraw.ImageDraw, font: ImageFont.ImageFont, text: str) -> int:
        b = d.textbbox((0, 0), text, font=font)
        return b[3] - b[1]

    gap_large = 18
    gap_med = 12

    for ln in lines_title:
        tdraw.text((text_x, y), ln, font=font_title, fill=(55, 45, 85), anchor="rt")
        y += line_h(tdraw, font_title, ln) + gap_large

    for ln in lines_sub:
        tdraw.text((text_x, y), ln, font=font_sub, fill=(75, 65, 105), anchor="rt")
        y += line_h(tdraw, font_sub, ln) + gap_med

    y += 8
    for ln in lines_small:
        tdraw.text((text_x, y), ln, font=font_small, fill=(*LAVENDER[:3],), anchor="rt")
        y += line_h(tdraw, font_small, ln) + gap_med

    out = canvas.convert("RGB")
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    out.save(args.out, quality=95, optimize=True)
    print(f"Wrote {args.out} ({W}x{H})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
