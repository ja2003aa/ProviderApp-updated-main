#!/usr/bin/env python3
"""
Print-ready roll-up banner: 60 cm (width) x 160 cm (height) at 150 DPI.
Visual style matches the horizontal promo banner (lavender blobs, tilted phone, SF Arabic Rounded).

Requires: Pillow. Arabic shaping: arabic-reshaper, python-bidi (see scripts/banner_deps).
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

_ROOT = Path(__file__).resolve().parents[1]
_DEPS = Path(__file__).resolve().parent / "banner_deps"
if _DEPS.is_dir():
    sys.path.insert(0, str(_DEPS))

import arabic_reshaper
from bidi.algorithm import get_display
from PIL import Image, ImageDraw, ImageFont, ImageFilter

DPI = 150
CM_W = 60
CM_H = 160

W_PX = int(round(CM_W / 2.54 * DPI))
H_PX = int(round(CM_H / 2.54 * DPI))

TITLE = "احجزي خدمات الجمال بسهولة"
SUBTITLE = "تجربة سهلة وسريعة لحجز مواعيد خبيرات التجميل"

# Match first banner palette (lavender / plum / accent #9B86BD)
ACCENT = (155, 134, 189)
ACCENT_DEEP = (120, 95, 155)
BG_TOP = (248, 245, 252)
BG_BOTTOM = (255, 255, 255)
TITLE_RGB = (88, 68, 118)
SUBTITLE_RGB = (118, 102, 142)

TILT_DEG = -8.5  # counter-clockwise, same “lean” as horizontal banner

_FONT_ROUND = Path("/System/Library/Fonts/SFArabicRounded.ttf")
_FONT_PLAIN = Path("/System/Library/Fonts/SFArabic.ttf")


def pick_font() -> Path:
    if _FONT_ROUND.is_file():
        return _FONT_ROUND
    return _FONT_PLAIN


FONT_PATH = pick_font()


def shape_ar(text: str) -> str:
    shaped = arabic_reshaper.reshape(text)
    return get_display(shaped)


def vertical_gradient(width: int, height: int) -> Image.Image:
    img = Image.new("RGB", (width, height))
    d = ImageDraw.Draw(img)
    for y in range(height):
        t = y / max(height - 1, 1)
        r = int((1 - t) * BG_TOP[0] + t * BG_BOTTOM[0])
        g = int((1 - t) * BG_TOP[1] + t * BG_BOTTOM[1])
        b = int((1 - t) * BG_TOP[2] + t * BG_BOTTOM[2])
        d.rectangle([0, y, width, y + 1], fill=(r, g, b))
    return img


def soft_blob_layer(size: tuple[int, int]) -> Image.Image:
    w, h = size
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    dr = ImageDraw.Draw(layer)
    # Top-left organic wash
    dr.ellipse((-int(w * 0.35), -int(h * 0.12), int(w * 0.62), int(h * 0.42)), fill=(*ACCENT, 38))
    dr.ellipse((-int(w * 0.22), int(h * 0.02), int(w * 0.48), int(h * 0.38)), fill=(*ACCENT_DEEP, 22))
    # Bottom-right wash
    dr.ellipse(
        (int(w * 0.28), int(h * 0.52), int(w * 1.18), int(h * 1.12)),
        fill=(*ACCENT, 34),
    )
    dr.ellipse(
        (int(w * 0.42), int(h * 0.62), int(w * 1.05), int(h * 1.02)),
        fill=(200, 185, 225, 26),
    )
    layer = layer.filter(ImageFilter.GaussianBlur(max(28, min(w, h) // 35)))
    return layer


def add_corner_flourish(base: Image.Image) -> Image.Image:
    """Thin curved accent like the first banner (subtle arc, top-right)."""
    w, h = base.size
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    dr = ImageDraw.Draw(layer)
    dr.arc(
        (int(w * 0.52), -int(h * 0.02), int(w * 1.05), int(h * 0.28)),
        start=200,
        end=310,
        fill=(*ACCENT, 200),
        width=max(3, w // 420),
    )
    dr.arc(
        (int(w * 0.54), int(h * 0.01), int(w * 0.98), int(h * 0.24)),
        start=210,
        end=300,
        fill=(*ACCENT, 90),
        width=max(2, w // 520),
    )
    base_rgba = base.convert("RGBA")
    return Image.alpha_composite(base_rgba, layer).convert("RGB")


def blend_soft_light(base: Image.Image, overlay_rgba: Image.Image) -> Image.Image:
    base_rgba = base.convert("RGBA")
    out = Image.alpha_composite(base_rgba, overlay_rgba)
    return out.convert("RGB")


def bbox_rotated(w: float, h: float, deg: float) -> tuple[float, float]:
    rad = math.radians(abs(deg))
    rw = abs(w * math.cos(rad)) + abs(h * math.sin(rad))
    rh = abs(w * math.sin(rad)) + abs(h * math.cos(rad))
    return rw, rh


def fit_font_size(
    draw: ImageDraw.ImageDraw,
    text: str,
    font_path: Path,
    max_w: int,
    max_h: int,
    min_size: int,
    max_size: int,
) -> tuple[ImageFont.FreeTypeFont, tuple[int, int, int, int]]:
    shaped = shape_ar(text)
    size = max_size
    font: ImageFont.FreeTypeFont | None = None
    bbox = (0, 0, 0, 0)
    while size >= min_size:
        font = ImageFont.truetype(str(font_path), size)
        bbox = draw.textbbox((0, 0), shaped, font=font)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        if tw <= max_w and th <= max_h:
            return font, bbox
        size -= 2
    assert font is not None
    return font, bbox


def wrap_subtitle(
    draw: ImageDraw.ImageDraw,
    font: ImageFont.FreeTypeFont,
    text: str,
    max_w: int,
) -> list[str]:
    words = text.split()
    lines: list[str] = []
    current: list[str] = []
    for w in words:
        trial = " ".join(current + [w]) if current else w
        st = shape_ar(trial)
        bbox = draw.textbbox((0, 0), st, font=font)
        if bbox[2] - bbox[0] <= max_w:
            current.append(w)
        else:
            if current:
                lines.append(" ".join(current))
            current = [w]
    if current:
        lines.append(" ".join(current))
    return lines


def draw_title_underline(
    img: Image.Image,
    title_center_x: int,
    title_baseline_y: int,
    title_width: int,
    margin_x: int,
    content_w: int,
) -> None:
    """Thin accent line + dot, similar to first horizontal banner."""
    dr = ImageDraw.Draw(img)
    line_w = min(int(content_w * 0.62), max(title_width + int(content_w * 0.08), int(content_w * 0.45)))
    half = line_w // 2
    y = title_baseline_y + int(img.height * 0.018)
    x1 = title_center_x - half
    x2 = title_center_x + half
    stroke = max(3, img.width // 520)
    dr.line((x1, y, x2, y), fill=ACCENT, width=stroke)
    r = max(5, img.width // 380)
    # Dot at the line’s left end (visual accent)
    dr.ellipse((x1 - r, y - r, x1 + r, y + r), fill=ACCENT)


def build_tilted_phone_stack(
    phone: Image.Image,
    target_rw: float,
    target_rh: float,
    angle: float,
) -> Image.Image:
    """Scale phone then rotate with soft shadow; RGBA canvas."""
    pw, ph = phone.size
    lo, hi = 0.02, 4.0
    best_scale = lo
    for _ in range(36):
        mid = (lo + hi) / 2
        rw, rh = bbox_rotated(pw * mid, ph * mid, angle)
        if rw <= target_rw * 0.995 and rh <= target_rh * 0.995:
            best_scale = mid
            lo = mid
        else:
            hi = mid
    scale = best_scale
    nw, nh = int(pw * scale), int(ph * scale)
    im = phone.resize((nw, nh), Image.Resampling.LANCZOS).convert("RGBA")
    rot = im.rotate(angle, expand=True, resample=Image.Resampling.BICUBIC, fillcolor=(0, 0, 0, 0))
    rw, rh = rot.size
    # Shadow from alpha
    a = rot.split()[3]
    shadow = Image.new("RGBA", (rw, rh), (0, 0, 0, 0))
    dark = Image.merge(
        "RGBA",
        (
            Image.new("L", (rw, rh), 75),
            Image.new("L", (rw, rh), 55),
            Image.new("L", (rw, rh), 95),
            a.point(lambda p: int(min(220, p * 0.32))),
        ),
    )
    shadow = dark.filter(ImageFilter.GaussianBlur(max(18, rw // 28)))
    off_x, off_y = int(rw * 0.035), int(rh * 0.055)
    canvas = Image.new("RGBA", (rw + off_x + 60, rh + off_y + 60), (0, 0, 0, 0))
    canvas.paste(shadow, (30 + off_x, 30 + off_y), shadow)
    canvas.paste(rot, (30, 30), rot)
    return canvas


def pick_subtitle_font(
    draw: ImageDraw.ImageDraw,
    font_path: Path,
    text: str,
    content_w: int,
    max_h: int,
) -> tuple[ImageFont.FreeTypeFont, list[str]]:
    lines: list[str] = []
    sub_font: ImageFont.FreeTypeFont | None = None
    for size in range(96, 34, -2):
        trial = ImageFont.truetype(str(font_path), size)
        cand = wrap_subtitle(draw, trial, text, content_w)
        lh = int(size * 1.38)
        if cand and len(cand) * lh <= max_h:
            sub_font = trial
            lines = cand
            break
    if sub_font is None:
        sub_font = ImageFont.truetype(str(font_path), 36)
        lines = wrap_subtitle(draw, sub_font, text, content_w)
    return sub_font, lines


def main() -> None:
    if len(sys.argv) < 2:
        print("Usage: generate_roll_up_banner.py <phone_screenshot.png> [out.png]", file=sys.stderr)
        sys.exit(1)
    phone_path = Path(sys.argv[1]).expanduser().resolve()
    out_path = (
        Path(sys.argv[2]).expanduser().resolve()
        if len(sys.argv) > 2
        else _ROOT / "assets" / "banner_roll_up_60x160cm_150dpi.png"
    )
    if not phone_path.is_file():
        print(f"Missing image: {phone_path}", file=sys.stderr)
        sys.exit(1)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    if not FONT_PATH.is_file():
        print(f"Arabic font not found: {FONT_PATH}", file=sys.stderr)
        sys.exit(1)

    img = vertical_gradient(W_PX, H_PX)
    img = blend_soft_light(img, soft_blob_layer((W_PX, H_PX)))
    img = add_corner_flourish(img)
    draw = ImageDraw.Draw(img)

    margin_x = int(W_PX * 0.072)
    content_w = W_PX - 2 * margin_x

    # --- Regions (portrait): title top → phone center → subtitle bottom
    y_cursor = int(H_PX * 0.045)
    title_max_h = int(H_PX * 0.11)
    title_font, _ = fit_font_size(
        draw, TITLE, FONT_PATH, content_w, title_max_h, min_size=44, max_size=168
    )
    st = shape_ar(TITLE)
    tb = draw.textbbox((0, 0), st, font=title_font)
    tw = tb[2] - tb[0]
    th = tb[3] - tb[1]
    tx = (W_PX - tw) // 2 - tb[0]
    ty = y_cursor - tb[1]
    draw.text((tx, ty), st, font=title_font, fill=TITLE_RGB)
    title_center_x = W_PX // 2
    title_baseline_y = ty + th
    draw_title_underline(img, title_center_x, title_baseline_y, tw, margin_x, content_w)

    subtitle_reserve = int(H_PX * 0.22)
    phone_zone_top = int(H_PX * 0.20)
    phone_zone_bottom = H_PX - subtitle_reserve - int(H_PX * 0.04)
    phone_zone_h = max(phone_zone_bottom - phone_zone_top, int(H_PX * 0.35))
    phone_zone_cy = phone_zone_top + phone_zone_h // 2
    zone_pad_w = int(W_PX * 0.06)
    target_rw = W_PX - 2 * margin_x - zone_pad_w
    target_rh = phone_zone_h - int(H_PX * 0.04)

    phone = Image.open(phone_path).convert("RGB")
    stack = build_tilted_phone_stack(phone, target_rw, target_rh, TILT_DEG)
    sw, sh = stack.size
    sx = (W_PX - sw) // 2
    sy = phone_zone_cy - sh // 2
    img.paste(stack, (sx, sy), stack)

    phone_visual_bottom = sy + sh

    sub_margin_top = int(H_PX * 0.032)
    sub_y0 = phone_visual_bottom + sub_margin_top
    bottom_margin = int(H_PX * 0.045)
    sub_max_h = max(int(H_PX * 0.12), H_PX - sub_y0 - bottom_margin)
    sub_font, lines = pick_subtitle_font(draw, FONT_PATH, SUBTITLE, content_w, sub_max_h)
    line_height = int((getattr(sub_font, "size", 40) or 40) * 1.38)
    block_h = len(lines) * line_height
    remaining = H_PX - sub_y0 - bottom_margin
    if block_h + int(H_PX * 0.012) < remaining:
        sub_y0 += max(0, (remaining - block_h) // 2)

    for i, line in enumerate(lines):
        sl = shape_ar(line)
        bb = draw.textbbox((0, 0), sl, font=sub_font)
        lw = bb[2] - bb[0]
        lx = (W_PX - lw) // 2 - bb[0]
        ly = sub_y0 + i * line_height - bb[1]
        draw.text((lx, ly), sl, font=sub_font, fill=SUBTITLE_RGB)

    img.save(out_path, format="PNG", dpi=(DPI, DPI))
    pdf_path = out_path.with_suffix(".pdf")
    img.save(pdf_path, "PDF", resolution=float(DPI))
    print(out_path)
    print(pdf_path)
    print(f"pixels: {W_PX}x{H_PX}, dpi: {DPI} (≈{CM_W}×{CM_H} cm)")


if __name__ == "__main__":
    main()
