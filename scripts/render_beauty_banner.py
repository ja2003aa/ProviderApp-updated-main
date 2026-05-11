#!/usr/bin/env python3
"""Compose a marketing banner: app screenshot + Arabic headline (RTL shaped)."""

from __future__ import annotations

import argparse
from pathlib import Path

import arabic_reshaper
from bidi.algorithm import get_display
from PIL import Image, ImageDraw, ImageFont

# App palette (soft purple / neutrals)
PURPLE_ACCENT = (155, 135, 181)  # #9b87b5
PURPLE_DEEP = (90, 69, 120)  # #5a4578
PURPLE_MUTED = (118, 100, 147)  # #766493
BG_TOP = (252, 250, 255)
BG_BOTTOM = (237, 232, 247)


def shape_ar(text: str) -> str:
    return get_display(arabic_reshaper.reshape(text))


def linear_gradient(size: tuple[int, int], top_rgb: tuple[int, int, int], bottom_rgb: tuple[int, int, int]) -> Image.Image:
    w, h = size
    img = Image.new("RGB", (w, h))
    px = img.load()
    for y in range(h):
        t = y / max(h - 1, 1)
        r = int(top_rgb[0] * (1 - t) + bottom_rgb[0] * t)
        g = int(top_rgb[1] * (1 - t) + bottom_rgb[1] * t)
        b = int(top_rgb[2] * (1 - t) + bottom_rgb[2] * t)
        for x in range(w):
            px[x, y] = (r, g, b)
    return img


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--screenshot",
        type=Path,
        default=Path(__file__).resolve().parent.parent
        / "assets"
        / "app-home-screenshot.png",
        help="Path to phone screenshot PNG",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=Path(__file__).resolve().parent.parent / "assets" / "banner_beauty_booking_ar.png",
    )
    parser.add_argument("--width", type=int, default=1600)
    parser.add_argument("--height", type=int, default=720)
    args = parser.parse_args()

    title = "احجزي خدمات الجمال بسهولة"
    sub_lines = [
        "تجربة سهلة وسريعة لحجز مواعيد",
        "خبيرات التجميل",
    ]

    font_path = "/System/Library/Fonts/Supplemental/Arial Unicode.ttf"
    font_title = ImageFont.truetype(font_path, 52)
    font_sub = ImageFont.truetype(font_path, 30)

    shot = Image.open(args.screenshot).convert("RGBA")
    # Target phone height with padding inside canvas
    phone_target_h = int(args.height * 0.88)
    scale = phone_target_h / shot.height
    new_w = int(shot.width * scale)
    new_h = int(shot.height * scale)
    shot = shot.resize((new_w, new_h), Image.Resampling.LANCZOS)

    canvas = linear_gradient((args.width, args.height), BG_TOP, BG_BOTTOM)
    draw = ImageDraw.Draw(canvas)

    # Decorative soft panel on the right for text legibility
    panel_margin = 48
    panel_x0 = int(args.width * 0.48)
    overlay = Image.new("RGBA", (args.width - panel_x0 + panel_margin, args.height), (255, 255, 255, 0))
    od = ImageDraw.Draw(overlay)
    od.rounded_rectangle(
        (0, 36, overlay.width - panel_margin, args.height - 36),
        radius=36,
        fill=(255, 255, 255, 220),
    )
    canvas.paste(overlay, (panel_x0 - panel_margin, 0), overlay)

    # Accent bar (RTL visual anchor on the right)
    bar_w = 6
    draw.rounded_rectangle(
        (args.width - 48 - bar_w, 80, args.width - 48, args.height - 80),
        radius=3,
        fill=PURPLE_ACCENT,
    )

    # Drop shadow + phone
    px = 72
    py = (args.height - new_h) // 2
    shadow = Image.new("RGBA", (new_w + 24, new_h + 24), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((10, 10, new_w + 18, new_h + 18), radius=42, fill=(40, 30, 70, 55))
    canvas.paste(shadow, (px - 8, py - 8), shadow)
    canvas.paste(shot, (px, py), shot)

    # Text block (right side)
    text_right = args.width - 88
    title_shaped = shape_ar(title)
    sub_shaped = [shape_ar(s) for s in sub_lines]

    ty = args.height // 2 - 110
    draw.text((text_right, ty), title_shaped, font=font_title, fill=PURPLE_DEEP, anchor="rm")

    sy = ty + 72
    for line in sub_shaped:
        draw.text((text_right, sy), line, font=font_sub, fill=PURPLE_MUTED, anchor="rm")
        sy += 44

    args.out.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(args.out, "PNG", optimize=True)
    print(f"Wrote {args.out}")


if __name__ == "__main__":
    main()
