#!/usr/bin/env python3
"""
Slice and color-grade Gemi concept art into clean transparent PNG game assets
ready for the Vite + React MVP (public/sprites/ and public/portraits/).
"""

from __future__ import annotations

import os
import shutil
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CONCEPT_DIR = ROOT / "assets" / "concept"
ARTIFACT_DIR = Path(os.environ.get("NEKO_WORDS_ARTIFACT_DIR", str(CONCEPT_DIR)))
SPRITES_DIR = ROOT / "public" / "sprites"
PORTRAITS_DIR = ROOT / "public" / "portraits"
PUBLIC_DATA_DIR = ROOT / "public" / "data"


def flood_remove_bg(img: Image.Image, tolerance: float = 28.0, feather: float = 12.0) -> Image.Image:
    """Remove solid background connected to image borders while keeping interior whites intact."""
    rgba = img.convert("RGBA")
    arr = np.array(rgba, dtype=np.float32)
    h, w, _ = arr.shape

    # Estimate background color from corners
    corners = np.array([
        arr[2, 2, :3],
        arr[2, w - 3, :3],
        arr[h - 3, 2, :3],
        arr[h - 3, w - 3, :3],
    ])
    bg = np.median(corners, axis=0)

    dist = np.linalg.norm(arr[:, :, :3] - bg, axis=2)
    visited = np.zeros((h, w), dtype=bool)
    bg_mask = np.zeros((h, w), dtype=bool)

    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            if dist[y, x] <= tolerance:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y, x] and dist[y, x] <= tolerance:
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        bg_mask[cy, cx] = True
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx]:
                if dist[ny, nx] <= tolerance:
                    visited[ny, nx] = True
                    q.append((ny, nx))

    alpha = np.full((h, w), 255.0, dtype=np.float32)
    alpha[bg_mask] = 0.0

    # Soft feather only for pixels directly touching bg_mask
    if feather > 0:
        dilated = np.zeros_like(bg_mask)
        dilated[1:, :] |= bg_mask[:-1, :]
        dilated[:-1, :] |= bg_mask[1:, :]
        dilated[:, 1:] |= bg_mask[:, :-1]
        dilated[:, :-1] |= bg_mask[:, 1:]
        edge = dilated & (~bg_mask)
        edge_factor = np.clip((dist - tolerance) / feather, 0.0, 1.0)
        alpha[edge] = 255.0 * edge_factor[edge]

    arr[:, :, 3] = alpha
    return Image.fromarray(arr.astype(np.uint8), mode="RGBA")


def trim_and_pad_square(img: Image.Image, pad: int = 12) -> Image.Image:
    bbox = img.getbbox()
    if not bbox:
        return img
    cropped = img.crop(bbox)
    cw, ch = cropped.size
    side = max(cw, ch) + pad * 2
    out = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    out.paste(cropped, ((side - cw) // 2, (side - ch) // 2))
    return out


def slice_pixel_sprites() -> None:
    src = ARTIFACT_DIR / "gemi_sprite_sheet_1797754111839.jpg"
    CONCEPT_DIR.mkdir(parents=True, exist_ok=True)
    SPRITES_DIR.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, CONCEPT_DIR / "gemi_pixel_purple_concept.jpg")

    img = Image.open(src)
    w, h = img.size
    cw, ch = w // 3, h // 2

    names = [
        ["px_idle.png", "px_walk.png", "px_read.png"],
        ["px_happy.png", "px_catch.png", "px_sleep.png"],
    ]

    for r in range(2):
        for c in range(3):
            cell = img.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch))
            clean = flood_remove_bg(cell, tolerance=26.0, feather=8.0)
            padded = trim_and_pad_square(clean, pad=14)
            padded.save(SPRITES_DIR / names[r][c])
            print(f"[SPRITE] Saved {names[r][c]} ({padded.size[0]}x{padded.size[1]})")


def recolor_anime_to_purple_gradient(img: Image.Image) -> Image.Image:
    """Shift silver-blue/indigo hair, ears, tail, and cape into Gemini violet-purple-pink gradient
    while preserving warm skin, golden stars/compass, and brown leather."""
    rgb = np.array(img.convert("RGB"), dtype=np.float32) / 255.0
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]

    maxc = np.maximum(np.maximum(r, g), b)
    minc = np.minimum(np.minimum(r, g), b)
    delta = maxc - minc
    sat = np.where(maxc > 1e-5, delta / (maxc + 1e-5), 0.0)

    # Hue in [0, 360)
    hue = np.zeros_like(maxc)
    mask_d = delta > 1e-5
    r_max = mask_d & (maxc == r)
    g_max = mask_d & (maxc == g)
    b_max = mask_d & (maxc == b)
    hue[r_max] = (60.0 * (((g[r_max] - b[r_max]) / delta[r_max]) % 6.0))
    hue[g_max] = (60.0 * (((b[g_max] - r[g_max]) / delta[g_max]) + 2.0))
    hue[b_max] = (60.0 * (((r[b_max] - g[b_max]) / delta[b_max]) + 4.0))

    # Avoid touching the soft cream background (very high value, warm slight yellow, low saturation)
    is_bg = (maxc > 0.92) & (sat < 0.08)

    # Mask 1: Cool blues/indigos/cyans (hair tips, cape, skirt, blue eye highlights) -> lush purple/violet
    cool_mask = (~is_bg) & (hue >= 175.0) & (hue <= 265.0) & (sat > 0.08)

    # Mask 2: Cool light silver-lavender hair/ears/tail (blue-tinted low-to-mid saturation, NOT warm skin)
    cool_silver_mask = (~is_bg) & (b >= r - 0.01) & (b >= g - 0.01) & (maxc < 0.94) & (maxc > 0.42) & (sat <= 0.28)

    # Vertical gradient factor across image for subtle violet -> rose-lavender shift
    h_img, w_img = maxc.shape
    y_grad = np.linspace(0.0, 1.0, h_img, dtype=np.float32)[:, None]

    out = rgb.copy()

    # Transform cool blues/indigos into vibrant violet-purple (boost red, trim green, keep blue rich)
    w_cool = cool_mask.astype(np.float32)
    out[:, :, 0] = np.clip(out[:, :, 0] + w_cool * (0.20 + 0.12 * y_grad) * (b - r * 0.35 + 0.22), 0.0, 1.0)
    out[:, :, 1] = np.clip(out[:, :, 1] - w_cool * 0.14 * (g - minc + 0.15), 0.0, 1.0)
    out[:, :, 2] = np.clip(out[:, :, 2] + w_cool * 0.05, 0.0, 1.0)

    # Smooth soft ramp for cool silver-blue hair/ears/tail -> luminous lavender-purple fading pinker downward
    blue_excess = np.clip((b - r + 0.03) / 0.08, 0.0, 1.0) * np.clip((b - g + 0.03) / 0.08, 0.0, 1.0)
    val_ramp = np.clip((0.97 - maxc) / 0.14, 0.0, 1.0) * np.clip((maxc - 0.35) / 0.12, 0.0, 1.0)
    sat_ramp = np.clip((0.35 - sat) / 0.15, 0.0, 1.0)
    w_sil = (~is_bg).astype(np.float32) * (~cool_mask).astype(np.float32) * blue_excess * val_ramp * sat_ramp * 0.78
    target_r = np.clip(out[:, :, 0] * 0.94 + 0.06 * y_grad, 0.0, 1.0)
    target_g = np.clip(out[:, :, 1] * 0.76 - 0.02, 0.0, 1.0)
    target_b = np.clip(out[:, :, 2] * 1.02 + 0.03, 0.0, 1.0)
    out[:, :, 0] = out[:, :, 0] * (1 - w_sil) + target_r * w_sil
    out[:, :, 1] = out[:, :, 1] * (1 - w_sil) + target_g * w_sil
    out[:, :, 2] = out[:, :, 2] * (1 - w_sil) + target_b * w_sil

    return Image.fromarray((out * 255.0).astype(np.uint8), mode="RGB")


def keep_largest_component(img: Image.Image) -> Image.Image:
    """Drop tiny stray fragments from neighboring busts in concept sheets."""
    arr = np.array(img)
    fg = arr[:, :, 3] > 20
    h, w = fg.shape
    visited = np.zeros((h, w), dtype=bool)
    best_pixels: list[tuple[int, int]] = []
    for y in range(h):
        for x in range(w):
            if fg[y, x] and not visited[y, x]:
                comp: list[tuple[int, int]] = []
                q = deque([(y, x)])
                visited[y, x] = True
                while q:
                    cy, cx = q.popleft()
                    comp.append((cy, cx))
                    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                        if 0 <= ny < h and 0 <= nx < w and fg[ny, nx] and not visited[ny, nx]:
                            visited[ny, nx] = True
                            q.append((ny, nx))
                if len(comp) > len(best_pixels):
                    best_pixels = comp
    keep = np.zeros((h, w), dtype=bool)
    for y, x in best_pixels:
        keep[y, x] = True
    arr[~keep, 3] = 0
    return Image.fromarray(arr, mode="RGBA")


def slice_anime_portraits() -> None:
    src = CONCEPT_DIR / "gemi_anime_concept.jpg"
    PORTRAITS_DIR.mkdir(parents=True, exist_ok=True)
    img = Image.open(src)
    purple_sheet = recolor_anime_to_purple_gradient(img)
    purple_sheet.save(CONCEPT_DIR / "gemi_anime_purple_concept.jpg", quality=95)
    shutil.copy2(CONCEPT_DIR / "gemi_anime_purple_concept.jpg", ARTIFACT_DIR / "gemi_anime_purple_concept.jpg")
    print("[ANIME] Saved purple-gradient concept sheet")

    w, h = purple_sheet.size
    crops = {
        "idle_smile.png": (int(w * 0.10), int(h * 0.03), int(w * 0.44), int(h * 0.98)),
        "praise_sparkle.png": (int(w * 0.52), int(h * 0.04), int(w * 0.745), int(h * 0.50)),
        "reading_focus.png": (int(w * 0.72), int(h * 0.27), int(w * 0.96), int(h * 0.71)),
        "caught_squint.png": (int(w * 0.52), int(h * 0.50), int(w * 0.745), int(h * 0.96)),
    }

    for fname, box in crops.items():
        sub = purple_sheet.crop(box)
        clean = flood_remove_bg(sub, tolerance=22.0, feather=14.0)
        clean = keep_largest_component(clean)
        bbox = clean.getbbox()
        if bbox:
            clean = clean.crop(bbox)
        clean.save(PORTRAITS_DIR / fname)
        print(f"[PORTRAIT] Saved {fname} ({clean.size[0]}x{clean.size[1]})")


def copy_corpus_to_public() -> None:
    dist = ROOT / "data" / "dist"
    PUBLIC_DATA_DIR.mkdir(parents=True, exist_ok=True)
    for f in dist.glob("*.json"):
        shutil.copy2(f, PUBLIC_DATA_DIR / f.name)
    print(f"[DATA] Copied corpus bundles to {PUBLIC_DATA_DIR.relative_to(ROOT)}")


if __name__ == "__main__":
    slice_pixel_sprites()
    slice_anime_portraits()
    copy_corpus_to_public()
    print("\nAll art and data assets processed successfully!")
