#!/usr/bin/env python3
"""Langkah 5: render storyboard.json -> MP4 vertikal 1080x1920 30 fps (karakter kartun bergerak).

    python -m engine.render video  stories/NNN/storyboard.json out.mp4
    python -m engine.render frame  stories/NNN/storyboard.json SCENE DETIK out.png   (SCENE mulai dari 1)
    python -m engine.render sheet  stories/NNN/storyboard.json out.png               (contact sheet semua scene)

Butuh: Pillow, numpy, ffmpeg. Membaca `durasi` per scene + `voice` dari storyboard (hasil Langkah 4).
Bila `durasi` tidak ada, dihitung dari panjang suara/jumlah kata, dan bila `tts` = auto mencoba TTS sendiri.
"""
import json, math, os, random, shutil, subprocess, sys, tempfile, wave, zlib
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H, FPS, SR = 1080, 1920, 30, 44100
INK = (29, 24, 48)
SHADOW = (88, 70, 150)
HORIZON = 1150
FEET = 1310
FONTS = ["/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf",
         "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
         "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
         "/System/Library/Fonts/Supplemental/Arial Bold.ttf", "C:/Windows/Fonts/arialbd.ttf"]
_fc = {}

def font(size):
    size = max(int(size), 8)
    if size not in _fc:
        _fc[size] = next((ImageFont.truetype(p, size) for p in FONTS if os.path.exists(p)),
                         None) or ImageFont.load_default()
    return _fc[size]

def rgb(h):
    h = h.lstrip("#"); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

def mix(a, b, k):
    return tuple(int(a[i] + (b[i] - a[i]) * k) for i in range(3))

def clamp(v, a=0.0, b=1.0):
    return max(a, min(b, v))

def ease(t):
    t = clamp(t); return t * t * (3 - 2 * t)

def back(t):
    t = clamp(t); return 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2

SETS = {
    "kota":    ("#3b3a8f", "#ffb36b", "#6a5fb8", "#c98a6b", "#e6a77a"),
    "desa":    ("#4a4aa0", "#ffc27a", "#7a6cc0", "#c79a5e", "#e8b679"),
    "istana":  ("#3d2f86", "#ffa865", "#7b5bb0", "#d39a6a", "#f0bb85"),
    "laut":    ("#3a4a9c", "#ffbf80", "#6e7fc8", "#3f6fb8", "#7fa6d8"),
    "gurun":   ("#4b3c96", "#ffb070", "#a06aa8", "#e0a060", "#f5c27e"),
    "ruangan": ("#7a4f7d", "#f2b98a", "#8a5f8f", "#9a6a55", "#b98468"),
    "sawah":   ("#4a4aa0", "#ffc27a", "#7a6cc0", "#6ea85a", "#9ccf73"),
    "malam":   ("#141237", "#4a3c8c", "#2e2a66", "#3b3570", "#55498a"),
}
_bgc = {}

def build_set(name):
    if name in _bgc: return _bgc[name]
    st, sh, sil, gn, gf = [rgb(c) for c in SETS.get(name, SETS["kota"])]
    rnd = random.Random(zlib.crc32(name.encode()))  # deterministik antar proses
    FW, NW = W + 260, W + 520
    far = Image.new("RGB", (FW, H))
    d = ImageDraw.Draw(far)
    for y in range(HORIZON):
        d.line([(0, y), (FW, y)], fill=mix(st, sh, (y / HORIZON) ** 1.6))
    if name not in ("ruangan",):
        glow = Image.new("RGBA", (FW, H), (0, 0, 0, 0))
        g = ImageDraw.Draw(glow)
        sx, sy = int(FW * 0.72), HORIZON - 170
        col = (255, 236, 180) if name != "malam" else (235, 235, 255)
        g.ellipse([sx - 330, sy - 330, sx + 330, sy + 330], fill=col + (90,))
        glow = glow.filter(ImageFilter.GaussianBlur(90))
        far.paste(glow, (0, 0), glow)
        d = ImageDraw.Draw(far)
        d.ellipse([sx - 120, sy - 120, sx + 120, sy + 120], fill=col)
        if name == "malam":
            for _ in range(70):
                x, y = rnd.randint(0, FW), rnd.randint(0, HORIZON - 200)
                d.ellipse([x - 3, y - 3, x + 3, y + 3], fill=(255, 255, 230))
    far_sil = mix(sil, sh, 0.25)
    if name in ("kota", "malam"):
        x = 0
        while x < FW:
            w, h = rnd.randint(90, 180), rnd.randint(220, 520)
            d.rectangle([x, HORIZON - h, x + w, HORIZON], fill=far_sil); x += w + rnd.randint(0, 20)
    elif name in ("desa", "istana", "laut", "sawah"):
        pts = [(0, HORIZON)] + [(x, HORIZON - 120 - 90 * math.sin(x / 210 + 1) - 40 * math.sin(x / 77))
                               for x in range(0, FW + 40, 40)] + [(FW, HORIZON)]
        d.polygon(pts, fill=far_sil)
    elif name == "gurun":
        for cx in (200, 760, 1150):
            d.polygon([(cx - 260, HORIZON), (cx, HORIZON - 330), (cx + 260, HORIZON)], fill=far_sil)
    elif name == "ruangan":
        d.rectangle([0, 0, FW, HORIZON], fill=(214, 150, 120))
        for wx in (160, 760):
            d.rectangle([wx, 330, wx + 300, 760], fill=(255, 196, 130), outline=INK, width=10)
            d.line([(wx + 150, 330), (wx + 150, 760)], fill=INK, width=8)
            d.line([(wx, 545), (wx + 300, 545)], fill=INK, width=8)
        d.rectangle([0, HORIZON - 60, FW, HORIZON], fill=(160, 100, 90))

    near = Image.new("RGBA", (NW, H), (0, 0, 0, 0))
    n = ImageDraw.Draw(near)
    for y in range(HORIZON, H):
        n.line([(0, y), (NW, y)], fill=mix(gf, gn, ((y - HORIZON) / (H - HORIZON)) ** 0.8) + (255,))
    if name == "laut":
        for i, y in enumerate(range(HORIZON + 20, H, 60)):
            n.line([(0, y), (NW, y)], fill=mix(gf, (255, 220, 170), 0.35) + (160,), width=6)
        n.rectangle([0, FEET - 60, NW, H], fill=(150, 95, 70, 255))
        for x in range(0, NW, 120):
            n.line([(x, FEET - 60), (x, H)], fill=INK + (255,), width=6)
        n.line([(0, FEET - 60), (NW, FEET - 60)], fill=INK + (255,), width=8)
    elif name == "sawah":
        y, h = HORIZON + 6, 34.0
        while y < H:
            y2 = min(int(y + h * 0.72), H)
            sky = mix((150, 190, 215), (255, 205, 150), clamp((y - HORIZON) / 500))
            n.rectangle([0, int(y), NW, y2], fill=sky + (255,))
            n.line([(0, int(y) + 3), (NW, int(y) + 3)], fill=(255, 255, 255, 90), width=3)
            gap = max(int(18 + (y - HORIZON) / 9), 18)
            for x in range(rnd.randint(0, gap), NW, gap):
                bl = 8 + (y - HORIZON) / 11
                for dx in (-5, 0, 5):
                    n.line([(x, y2), (x + dx * (bl / 14), y2 - bl)], fill=(70, 150, 70, 255), width=max(int(bl / 6), 2))
            n.rectangle([0, y2, NW, int(y + h)], fill=mix(gn, (90, 70, 60), 0.35) + (255,))
            y += h; h *= 1.22
        n.rectangle([0, FEET - 45, NW, FEET + 75], fill=(176, 130, 88, 255))      # pematang tempat tokoh berdiri
        n.line([(0, FEET - 45), (NW, FEET - 45)], fill=INK + (255,), width=6)
        n.line([(0, FEET + 75), (NW, FEET + 75)], fill=INK + (255,), width=6)
    else:
        vx = NW // 2
        for k in range(-10, 11):
            n.line([(vx + k * 40, HORIZON), (vx + k * 260, H)], fill=mix(gn, SHADOW, 0.25) + (55,), width=4)
    mid = mix(sil, (255, 190, 140), 0.25)
    if name in ("kota", "malam"):
        x = 20
        while x < NW:
            w, h = rnd.randint(170, 260), rnd.randint(330, 560)
            base = mix(mid, SHADOW, rnd.random() * 0.3)
            n.rectangle([x, HORIZON - h, x + w, HORIZON + 10], fill=base + (255,), outline=INK + (255,), width=8)
            n.rectangle([x + w - 34, HORIZON - h + 8, x + w - 8, HORIZON + 4], fill=(255, 200, 140, 120))
            for wy in range(HORIZON - h + 40, HORIZON - 40, 70):
                for wx in range(x + 25, x + w - 40, 55):
                    lit = rnd.random() < (0.7 if name == "malam" else 0.35)
                    n.rectangle([wx, wy, wx + 28, wy + 38], fill=((255, 214, 120) if lit else mix(base, INK, .3)) + (255,))
            x += w + rnd.randint(30, 80)
    elif name in ("desa", "sawah"):
        for x in range(30, NW, 330):
            c = mix((235, 170, 120), SHADOW, rnd.random() * 0.3)
            n.rectangle([x, HORIZON - 190, x + 220, HORIZON + 10], fill=c + (255,), outline=INK + (255,), width=8)
            n.polygon([(x - 30, HORIZON - 185), (x + 110, HORIZON - 320), (x + 250, HORIZON - 185)],
                      fill=(190, 80, 70, 255), outline=INK + (255,), width=8)
            n.rectangle([x + 85, HORIZON - 100, x + 135, HORIZON + 10], fill=(110, 60, 60, 255), outline=INK + (255,), width=6)
            tx = x + 280
            n.line([(tx, HORIZON + 10), (tx, HORIZON - 120)], fill=INK + (255,), width=14)
            n.ellipse([tx - 70, HORIZON - 260, tx + 70, HORIZON - 110], fill=(70, 130, 120, 255), outline=INK + (255,), width=8)
    elif name == "istana":
        n.rectangle([60, HORIZON - 470, NW - 60, HORIZON + 10], fill=(232, 176, 128, 255), outline=INK + (255,), width=10)
        n.polygon([(20, HORIZON - 465), (NW // 2, HORIZON - 700), (NW - 20, HORIZON - 465)],
                  fill=(196, 72, 72, 255), outline=INK + (255,), width=10)
        for x in range(130, NW - 100, 150):
            n.rectangle([x, HORIZON - 440, x + 50, HORIZON], fill=(255, 222, 170, 255), outline=INK + (255,), width=7)
        n.rectangle([NW // 2 - 90, HORIZON - 260, NW // 2 + 90, HORIZON + 10], fill=(120, 60, 70, 255), outline=INK + (255,), width=8)
        for i in range(3):
            n.rectangle([0, HORIZON + i * 18, NW, HORIZON + 18 + i * 18], fill=mix((240, 200, 160), SHADOW, i * .12) + (255,))
    elif name == "gurun":
        for x in range(0, NW, 400):
            n.ellipse([x - 200, HORIZON - 70, x + 300, HORIZON + 90], fill=mix(gf, (255, 220, 160), .3) + (255,))
    elif name == "ruangan":
        n.rectangle([60, HORIZON - 380, 340, HORIZON - 360], fill=(120, 70, 60, 255), outline=INK + (255,), width=6)
        for i, bx in enumerate(range(75, 320, 45)):
            n.rectangle([bx, HORIZON - 470 + (i % 2) * 20, bx + 35, HORIZON - 380],
                        fill=[(200, 80, 80), (80, 110, 190), (230, 180, 90)][i % 3] + (255,), outline=INK + (255,), width=4)
        for y in range(HORIZON, H, 90):
            n.line([(0, y), (NW, y)], fill=INK + (60,), width=4)
    _bgc[name] = (far, near)
    return _bgc[name]

def draw_hat(d, kind, x, cy, r, f, col):
    o = dict(outline=INK, width=8)
    if kind == "mahkota":
        y = cy - r + 15
        d.polygon([(x - 70, y), (x - 80, y - 90), (x - 35, y - 45), (x, y - 105), (x + 35, y - 45),
                   (x + 80, y - 90), (x + 70, y)], fill=(255, 200, 60), **o)
    elif kind == "topi":
        d.chord([x - r, cy - r - 10, x + r, cy + r - 40], 180, 360, fill=col, **o)
        d.rounded_rectangle([x + (f * 20) - 40 if f > 0 else x - r - 60, cy - 55,
                             x + r + 60 if f > 0 else x - f * 20 + 40, cy - 30], 10, fill=col, **o)
    elif kind == "peci":
        d.rounded_rectangle([x - 92, cy - r - 25, x + 92, cy - r + 50], 14, fill=(30, 30, 40), **o)
    elif kind == "caping":
        d.polygon([(x - r - 70, cy - 40), (x, cy - r - 100), (x + r + 70, cy - 40)], fill=(225, 185, 110), **o)
    elif kind == "helm":
        d.chord([x - r - 8, cy - r - 12, x + r + 8, cy + r - 20], 180, 360, fill=(150, 160, 185), **o)
    elif kind == "rambut":
        d.chord([x - r + 4, cy - r + 2, x + r - 4, cy + r - 60], 180, 360, fill=(60, 40, 40), **o)
    elif kind == "topi-pelaut":
        d.chord([x - r, cy - r - 5, x + r, cy + r - 50], 180, 360, fill=(240, 240, 250), **o)
        d.rectangle([x - r - 10, cy - 55, x + r + 10, cy - 35], fill=(40, 60, 120), **o)

def draw_char(d, ch, x, y, s, f, act, t, mood_t):
    body, skin = rgb(ch.get("warna", "#e76f51")), rgb(ch.get("kulit", "#ffd6a5"))
    lw = max(int(8 * s), 3)
    bob = math.sin(t * 4) * 5 * s
    walk = act == "jalan"
    jump = 0
    if act == "kaget": jump = -abs(math.sin(clamp(mood_t / 0.5) * math.pi)) * 90 * s
    if act == "senang": jump = -abs(math.sin(t * 7)) * 50 * s
    shake = math.sin(t * 40) * 6 * s if act == "tertawa" else 0
    x, y = x + shake, y + jump
    d.ellipse([x - 150 * s, y - 18 * s - jump, x + 60 * s, y + 18 * s - jump], fill=SHADOW + (110,))
    hip = y - 110 * s + bob
    sw = math.sin(t * 11) * 32 * s if walk else 0
    for side, k in ((-1, 1), (1, -1)):
        fx = x + side * 24 * s + k * sw
        d.line([(x + side * 24 * s, hip), (fx, y - 8 * s)], fill=INK, width=int(15 * s))
        d.ellipse([fx - 22 * s + f * 8 * s, y - 20 * s, fx + 22 * s + f * 8 * s, y + 4 * s], fill=INK)
    bx0, by0, bx1, by1 = x - 78 * s, hip - 195 * s, x + 78 * s, hip + 18 * s
    d.ellipse([bx0, by0, bx1, by1], fill=mix(body, (255, 230, 190), 0.45))
    d.ellipse([bx0 - 10 * s, by0 + 6 * s, bx1 - 18 * s, by1], fill=body)
    d.ellipse([bx0, by0, bx1, by1], outline=INK, width=lw)
    shy = hip - 145 * s
    swing = math.sin(t * 11) * 25 if walk else 0
    def arm(side, ang):
        sx = x + side * 62 * s
        a = math.radians(ang)
        ex, ey = sx + math.cos(a) * 105 * s * side, shy + math.sin(a) * 105 * s
        d.line([(sx, shy), (ex, ey)], fill=INK, width=int(13 * s))
        d.ellipse([ex - 14 * s, ey - 14 * s, ex + 14 * s, ey + 14 * s], fill=skin, outline=INK, width=max(lw - 3, 2))
    if act == "tunjuk":
        arm(f, -8); arm(-f, 75)
    elif act == "tertawa":
        arm(-1, 40 + 10 * math.sin(t * 20)); arm(1, 40 + 10 * math.sin(t * 20 + 1))
    elif act == "kaget":
        arm(-1, -60); arm(1, -60)
    elif act == "senang":
        arm(-1, -70 + 15 * math.sin(t * 7)); arm(1, -70 + 15 * math.sin(t * 7))
    elif act == "sombong":
        d.line([(x - 60 * s, shy + 30 * s), (x + 60 * s, shy + 45 * s)], fill=INK, width=int(16 * s))
        d.line([(x + 60 * s, shy + 30 * s), (x - 60 * s, shy + 45 * s)], fill=INK, width=int(16 * s))
    elif act == "pikir":
        arm(-f, 80); arm(f, -95)
    elif act == "sedih":
        arm(-1, 85); arm(1, 85)
    elif act == "bicara":
        arm(-f, 80); arm(f, -25 - 30 * abs(math.sin(t * 5)))
    else:
        arm(-1, 80 + swing); arm(1, 80 - swing)
    r = 118 * s
    cy = hip - 285 * s + (8 * s if act == "sedih" else 0) - (6 * s if act == "sombong" else 0)
    hat = ch.get("topi", "none")
    if hat == "kerudung":
        d.ellipse([x - r * 1.18, cy - r * 1.18, x + r * 1.18, cy + r * 1.3], fill=rgb(ch.get("warna_topi", "#9b5de5")), outline=INK, width=lw)
        r *= 0.92
    d.ellipse([x - r, cy - r, x + r, cy + r], fill=mix(skin, (255, 245, 225), 0.5))
    d.ellipse([x - r - 9 * s, cy - r + 5 * s, x + r - 16 * s, cy + r], fill=skin)
    d.ellipse([x - r, cy - r, x + r, cy + r], outline=INK, width=lw)
    if ch.get("jenggot"):
        d.chord([x - r * 0.8, cy + r * 0.05, x + r * 0.8, cy + r * 1.35], 0, 180, fill=(235, 235, 240), outline=INK, width=lw)
    ex = x + f * 22 * s
    ey = cy - 12 * s
    blink = (t % 3.3) < 0.12
    for side in (-1, 1):
        px = ex + side * 40 * s
        if act in ("kaget",):
            d.ellipse([px - 26 * s, ey - 30 * s, px + 26 * s, ey + 30 * s], fill=(255, 255, 255), outline=INK, width=max(lw - 2, 2))
            d.ellipse([px - 10 * s + f * 6 * s, ey - 10 * s, px + 10 * s + f * 6 * s, ey + 10 * s], fill=INK)
        elif blink or act in ("tertawa",):
            d.arc([px - 16 * s, ey - 12 * s, px + 16 * s, ey + 12 * s], 200, 340, fill=INK, width=int(7 * s))
        elif act == "sombong":
            d.line([(px - 16 * s, ey), (px + 16 * s, ey)], fill=INK, width=int(8 * s))
        else:
            d.ellipse([px - 13 * s, ey - 15 * s, px + 13 * s, ey + 15 * s], fill=INK)
        if act in ("sedih", "kaget", "pikir"):
            tilt = -1 if act == "sedih" else 1
            d.line([(px - 20 * s, ey - 42 * s - side * tilt * 8 * s), (px + 20 * s, ey - 42 * s + side * tilt * 8 * s)], fill=INK, width=int(7 * s))
    for side in (-1, 1):
        d.ellipse([ex + side * 72 * s - 18 * s, ey + 28 * s, ex + side * 72 * s + 18 * s, ey + 44 * s], fill=(255, 130, 130, 140))
    mx, my = ex, cy + 52 * s
    if act == "tertawa":
        d.chord([mx - 42 * s, my - 28 * s, mx + 42 * s, my + 40 * s], 0, 180, fill=(140, 30, 50), outline=INK, width=lw)
    elif act in ("bicara",) or (act == "jalan" and ch.get("_talk")):
        o = abs(math.sin(t * 17)) * 22 * s + 4 * s
        d.ellipse([mx - 18 * s, my - o / 2, mx + 18 * s, my + o / 2], fill=(140, 30, 50), outline=INK, width=max(lw - 3, 2))
    elif act == "kaget":
        d.ellipse([mx - 16 * s, my - 18 * s, mx + 16 * s, my + 18 * s], fill=(140, 30, 50), outline=INK, width=max(lw - 3, 2))
    elif act == "sedih":
        d.arc([mx - 26 * s, my, mx + 26 * s, my + 30 * s], 200, 340, fill=INK, width=int(7 * s))
    elif act == "sombong":
        d.arc([mx - 30 * s + f * 10 * s, my - 26 * s, mx + 30 * s + f * 10 * s, my + 10 * s], 20 if f > 0 else 70, 110 if f > 0 else 160, fill=INK, width=int(7 * s))
    else:
        d.arc([mx - 26 * s, my - 22 * s, mx + 26 * s, my + 10 * s], 30, 150, fill=INK, width=int(7 * s))
    if hat not in ("none", "kerudung"):
        draw_hat(d, hat, x, cy, r, f, rgb(ch.get("warna_topi", "#457b9d")))
    if act == "tertawa" and int(t * 4) % 2 == 0:
        d.text((x + f * 150 * s, cy - r - 10 * s), "HA HA", font=font(54 * s), anchor="mm", fill=(255, 255, 255), stroke_width=6, stroke_fill=INK)
    if act == "kaget":
        d.text((x, cy - r - 70 * s), "!", font=font(130 * s), anchor="mm", fill=(255, 220, 60), stroke_width=8, stroke_fill=INK)
    if act == "pikir":
        for i in range(3):
            if (t * 2) % 3 > i:
                d.ellipse([x + f * (r + 20 * s + i * 32 * s) - 10 * s, cy - r - i * 25 * s - 10 * s, x + f * (r + 20 * s + i * 32 * s) + 10 * s, cy - r - i * 25 * s + 10 * s], fill=(255, 255, 255), outline=INK, width=4)
    if act == "sedih":
        ty = ey + 25 * s + (t * 120 % 80) * s
        d.ellipse([ex + 40 * s - 8 * s, ty, ex + 40 * s + 8 * s, ty + 22 * s], fill=(120, 190, 255))
    return (x, cy - r)

def draw_prop(d, p, x, y, t, st):
    k, s = p.get("jenis", "peti"), p.get("skala", 1.0)
    a = p.get("anim", "")
    if a == "goyang": x += math.sin(t * 6) * 10 * s
    if a == "melayang": y -= 30 * s + math.sin(t * 3) * 20 * s
    if a == "jatuh": y -= (1 - ease(clamp((t - p.get("mulai", 0.3)) / 0.6))) * 900
    if a == "muncul": s *= back(clamp((t - p.get("mulai", 0.2)) / 0.45))
    if s <= 0.01: return
    o = dict(outline=INK, width=max(int(8 * s), 3))
    col = rgb(p["warna"]) if p.get("warna") else None
    d.ellipse([x - 110 * s, y - 14 * s, x + 50 * s, y + 14 * s], fill=SHADOW + (100,))
    if k == "guci":
        d.ellipse([x - 110 * s, y - 260 * s, x + 110 * s, y], fill=col or (205, 140, 70), **o)
        d.rectangle([x - 55 * s, y - 300 * s, x + 55 * s, y - 240 * s], fill=col or (205, 140, 70), **o)
        d.line([(x - 95 * s, y - 150 * s), (x + 95 * s, y - 150 * s)], fill=INK, width=int(6 * s))
    elif k == "peti":
        d.rectangle([x - 120 * s, y - 150 * s, x + 120 * s, y], fill=col or (170, 100, 60), **o)
        d.rectangle([x - 120 * s, y - 190 * s, x + 120 * s, y - 150 * s], fill=mix(col or (170, 100, 60), (255, 220, 160), .3), **o)
        d.rectangle([x - 18 * s, y - 165 * s, x + 18 * s, y - 120 * s], fill=(255, 200, 60), **o)
    elif k == "papan":
        d.line([(x, y), (x, y - 260 * s)], fill=INK, width=int(16 * s))
        d.rounded_rectangle([x - 170 * s, y - 380 * s, x + 170 * s, y - 230 * s], 18, fill=col or (245, 225, 180), **o)
        d.text((x, y - 305 * s), p.get("teks", ""), font=font(46 * s), anchor="mm", fill=INK)
    elif k == "bola":
        d.ellipse([x - 55 * s, y - 110 * s, x + 55 * s, y], fill=col or (230, 90, 70), **o)
        d.ellipse([x - 25 * s, y - 92 * s, x - 5 * s, y - 72 * s], fill=(255, 255, 255))
    elif k == "lonceng":
        ang = math.sin(t * 9) * 0.35 if a == "goyang" else 0
        cx, top = x, y - 330 * s
        d.line([(cx, top - 60 * s), (cx, top)], fill=INK, width=int(10 * s))
        pts = [(-70, 160), (-55, 30), (0, 0), (55, 30), (70, 160)]
        pts = [(cx + px * s * math.cos(ang) - py * s * math.sin(ang), top + px * s * math.sin(ang) + py * s * math.cos(ang)) for px, py in pts]
        d.polygon(pts, fill=col or (240, 190, 60), **o)
    elif k == "meja":
        d.rectangle([x - 190 * s, y - 170 * s, x + 190 * s, y - 140 * s], fill=col or (150, 95, 65), **o)
        for lx in (-160, 150):
            d.rectangle([x + lx * s, y - 140 * s, x + (lx + 14) * s, y], fill=INK)
    elif k == "pohon":
        d.rectangle([x - 22 * s, y - 220 * s, x + 22 * s, y], fill=(120, 75, 60), **o)
        d.ellipse([x - 150 * s, y - 470 * s, x + 150 * s, y - 180 * s], fill=col or (70, 135, 125), **o)
    elif k == "batu":
        d.chord([x - 130 * s, y - 170 * s, x + 130 * s, y + 80 * s], 180, 360, fill=col or (150, 140, 170), **o)
    elif k == "koin":
        for i in range(int(p.get("jumlah", 5))):
            d.ellipse([x - 60 * s, y - 30 * s - i * 26 * s, x + 60 * s, y - i * 26 * s], fill=col or (255, 205, 60), **o)
    elif k == "kapal":
        bob = math.sin(t * 2) * 10 * s
        d.polygon([(x - 260 * s, y - 120 * s + bob), (x + 260 * s, y - 120 * s + bob), (x + 190 * s, y + bob), (x - 190 * s, y + bob)], fill=col or (150, 85, 60), **o)
        d.line([(x, y - 120 * s + bob), (x, y - 520 * s + bob)], fill=INK, width=int(14 * s))
        d.polygon([(x + 10 * s, y - 500 * s + bob), (x + 200 * s, y - 200 * s + bob), (x + 10 * s, y - 180 * s + bob)], fill=(250, 240, 220), **o)
    elif k == "ikan":
        h = p.get("hadap", 1)
        yy = y - 55 * s - abs(math.sin(t * 3 + x * 0.01)) * 25 * s
        for r_ in (1.0, 1.5):
            d.ellipse([x - 90 * s * r_, y - 12 * s * r_, x + 90 * s * r_, y + 12 * s * r_], outline=(255, 255, 255, 140), width=4)
        d.polygon([(x - h * 70 * s, yy), (x - h * 120 * s, yy - 38 * s), (x - h * 120 * s, yy + 38 * s)], fill=col or (255, 140, 50), **o)
        d.ellipse([x - 80 * s, yy - 42 * s, x + 80 * s, yy + 42 * s], fill=col or (255, 140, 50), **o)
        d.ellipse([x + h * 40 * s - 8 * s, yy - 14 * s, x + h * 40 * s + 8 * s, yy + 2 * s], fill=(255, 255, 255), outline=INK, width=3)
        d.ellipse([x + h * 42 * s - 3 * s, yy - 9 * s, x + h * 42 * s + 3 * s, yy - 3 * s], fill=INK)
        d.arc([x - 20 * s, yy - 25 * s, x + 20 * s, yy + 25 * s], 100, 260, fill=INK, width=3)
    elif k == "padi":
        for i in range(-3, 4):
            top = (x + i * 14 * s + math.sin(t * 2 + i) * 6 * s, y - (150 + abs(i) * -8) * s)
            d.line([(x + i * 6 * s, y), top], fill=(80, 150, 70), width=max(int(7 * s), 2))
            d.ellipse([top[0] - 10 * s, top[1] - 22 * s, top[0] + 10 * s, top[1] + 12 * s], fill=(240, 200, 80), outline=INK, width=3)
    elif k == "teks":
        d.text((x, y - 120 * s), p.get("teks", "").replace("→", "»"), font=font(140 * s), anchor="mm", fill=col or (255, 220, 60), stroke_width=10, stroke_fill=INK)

def draw_bubble(d, text, hx, hy, k, below=False):
    if k <= 0: return
    f = font(int(54 * clamp(back(k), 0.01, 1.2)))
    words, lines, cur = text.split(), [], ""
    for w in words:
        test = (cur + " " + w).strip()
        if d.textlength(test, font=f) > 640 and cur: lines.append(cur); cur = w
        else: cur = test
    lines.append(cur)
    lh = f.size * 1.25
    bw = max(d.textlength(l, font=f) for l in lines) + 70
    bh = lh * len(lines) + 50
    cx = clamp(hx, bw / 2 + 40, W - bw / 2 - 120)
    by = max(hy - 70 - bh, 230)
    d.polygon([(hx - 25, by + bh - 5), (hx + 25, by + bh - 5), (hx + 5 * (1 if hx < cx else -1), by + bh + 55)], fill=(255, 255, 255), outline=INK, width=8)
    d.rounded_rectangle([cx - bw / 2, by, cx + bw / 2, by + bh], 36, fill=(255, 255, 255), outline=INK, width=8)
    d.rectangle([hx - 18, by + bh - 12, hx + 18, by + bh - 4], fill=(255, 255, 255))
    for i, l in enumerate(lines):
        d.text((cx, by + 25 + lh * i + lh / 2), l, font=f, anchor="mm", fill=INK)

def caption_chunks(text):
    words, out, i = text.split(), [], 0
    while i < len(words):
        w = words[i]
        if len(w) <= 8 and i + 1 < len(words) and len(words[i + 1]) <= 8 and not w.endswith((".", ",", "!", "?", ":")):
            out.append(w + " " + words[i + 1]); i += 2
        else:
            out.append(w); i += 1
    return out

def draw_caption(d, chunks, t, dur):
    if not chunks: return
    weights = [len(c) + 3 for c in chunks]
    tot, acc = sum(weights), 0
    span = max(dur - 0.15, 0.3)
    for c, wgt in zip(chunks, weights):
        start, end = acc / tot * span, (acc + wgt) / tot * span
        acc += wgt
        if start <= t < end or (c is chunks[-1] and t >= start):
            k = back((t - start) / 0.12)
            hot = any(ch.isdigit() for ch in c) or (c.strip(".,!?\"'").isupper() and len(c.strip(".,!?\"'")) > 1)
            f = font(int(112 * clamp(k, 0.3, 1.2)))
            while d.textlength(c, font=f) > W - 180 and f.size > 50: f = font(f.size - 6)
            d.text((W / 2 - 30, 1500), c, font=f, anchor="mm", fill=(255, 222, 60) if hot else (255, 255, 255),
                   stroke_width=14, stroke_fill=INK)
            return

# ---------------------------------------------------------------- audio
def tts(text, out_base, voice, lang):
    clean = text.replace('"', "")
    if shutil.which("edge-tts"):
        p = out_base + ".mp3"
        r = subprocess.run(["edge-tts", "--voice", voice, "--rate", "+12%", "--text", clean, "--write-media", p], capture_output=True)
        if r.returncode == 0 and os.path.exists(p) and os.path.getsize(p) > 1000: return p
    for eng in ("espeak-ng", "espeak"):
        if shutil.which(eng):
            p = out_base + ".wav"
            subprocess.run([eng, "-v", lang, "-s", "170", "-w", p, clean], capture_output=True)
            if os.path.exists(p) and os.path.getsize(p) > 1000: return p
    return None

def load_audio(path):
    raw = subprocess.run(["ffmpeg", "-v", "quiet", "-i", path, "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768

def tone(freq, dur, vol=0.3, decay=6.0, kind="sine"):
    tt = np.arange(int(dur * SR)) / SR
    w = np.sin(2 * np.pi * freq * tt) if kind == "sine" else np.sign(np.sin(2 * np.pi * freq * tt)) * 0.5
    return (w * np.exp(-decay * tt) * vol).astype(np.float32)

def sfx(kind):
    tt = np.arange(int(0.5 * SR)) / SR
    if kind == "pop":
        return (np.sin(2 * np.pi * (300 + 900 * tt[:SR // 8]) * tt[:SR // 8]) * np.exp(-30 * tt[:SR // 8]) * 0.35).astype(np.float32)
    if kind == "whoosh":
        n = np.random.default_rng(1).standard_normal(len(tt)).astype(np.float32)
        env = np.sin(np.pi * tt / tt[-1]) ** 2
        return (np.convolve(n, np.ones(40) / 40, "same") * env * 0.5).astype(np.float32)
    if kind == "boom":
        tt = np.arange(int(1.2 * SR)) / SR
        n = np.random.default_rng(2).standard_normal(len(tt)).astype(np.float32)
        return ((np.convolve(n, np.ones(200) / 200, "same") * 3 + np.sin(2 * np.pi * 45 * tt)) * np.exp(-3 * tt) * 0.6).astype(np.float32)
    if kind == "ding":
        return tone(1320, 1.0, 0.25, 4) + tone(1980, 1.0, 0.1, 5)
    return np.zeros(1, np.float32)

def music(total, bpm=104):
    n = int(total * SR) + SR
    out = np.zeros(n, np.float32)
    beat = 60 / bpm
    scale = [0, 2, 4, 7, 9, 12, 9, 7]
    bass = [0, 0, 5, 7]
    rnd = random.Random(3)
    i, t = 0, 0.0
    while t < total:
        st = int(t * SR)
        f = 392 * 2 ** (rnd.choice(scale) / 12)
        note = tone(f, beat * 0.9, 0.07, 7) + tone(f * 2, beat * 0.9, 0.02, 9)
        out[st:st + len(note)] += note[:n - st]
        if i % 2 == 0:
            b = tone(98 * 2 ** (bass[(i // 8) % 4] / 12), beat * 1.8, 0.12, 2.5)
            out[st:st + len(b)] += b[:n - st]
        if i % 2 == 1:
            hat = (np.random.default_rng(i).standard_normal(int(0.04 * SR)) * np.exp(-np.arange(int(0.04 * SR)) / 300) * 0.03).astype(np.float32)
            out[st:st + len(hat)] += hat[:n - st]
        i += 1; t += beat / 2
    return out

def add(buf, clip, at):
    st = int(at * SR)
    if st >= len(buf): return
    e = min(len(buf), st + len(clip)); buf[st:e] += clip[:e - st]

# ---------------------------------------------------------------- frame
def make_debris():
    rnd = random.Random(5)
    return [(rnd.uniform(0, W), rnd.uniform(-600, 0), rnd.uniform(20, 60), rnd.uniform(500, 1100)) for _ in range(40)]

def frame_at(sb, si, t, debris=None):
    """Gambar satu frame (PIL RGB 1080x1920) untuk scene ke-si (0-based) pada detik t dalam scene itu."""
    debris = debris or make_debris()
    s, cast = sb["scenes"][si], sb.get("tokoh", {})
    far, near = build_set(s.get("set", "kota"))
    dur = s["durasi"]
    cam = s.get("kamera", ["geser-kanan", "geser-kiri"][si % 2])
    if isinstance(cam, dict): cam = "diam"   # kamera kunci-frame hanya untuk render 3D
    chunks = caption_chunks(s["narasi"])
    bub = s.get("bubble")
    actors = s.get("aktor", [])
    focus = s.get("fokus") or (bub or {}).get("oleh")
    p = ease(t / dur)
    pan = {"geser-kanan": -90 + 180 * p, "geser-kiri": 90 - 180 * p}.get(cam, 0)
    pan += (1 - ease(t / 0.3)) * (260 if si % 2 == 0 else -260) if si > 0 else 0
    frame = far.crop((int(130 + pan * 0.35), 0, int(130 + pan * 0.35) + W, H)).convert("RGBA")
    nx = int(260 + pan)
    frame.alpha_composite(near.crop((nx, 0, nx + W, H)))
    d = ImageDraw.Draw(frame, "RGBA")
    for pr in s.get("props", []):
        draw_prop(d, pr, pr.get("x", 0.5) * W - pan, FEET + pr.get("dy", 0), t, s)
    heads = {}
    for a in sorted(actors, key=lambda a: a.get("dy", 0)):
        ch = dict(cast.get(a["id"], {}))
        x0 = a.get("x", 0.5)
        x1 = a.get("jalan_ke", x0)
        wk = clamp((t / dur - a.get("mulai", 0.0)) / max(a.get("lama", 0.85), 0.05))
        ax = (x0 + (x1 - x0) * ease(wk)) * W - pan
        act = a.get("aksi", "diam")
        if x1 != x0 and 0 < wk < 1: act = "jalan"
        if a.get("aksi_akhir") and t / dur > a.get("ganti", 0.6): act = a["aksi_akhir"]
        f = a.get("hadap", 1 if x1 >= x0 else -1)
        if act == "jalan": f = 1 if x1 >= x0 else -1
        heads[a["id"]] = draw_char(d, ch, ax, FEET + a.get("dy", 0), a.get("skala", 1.0), f, act, t + si * 1.7, t)
    if bub and bub.get("oleh") in heads:
        hx, hy = heads[bub["oleh"]]
        draw_bubble(d, bub["teks"], hx, hy, (t - dur * bub.get("mulai", 0.15)) / 0.35)
    ef = s.get("efek", "")
    if ef == "puing":
        for (dx, dy0, sz, sp) in debris:
            yy = dy0 + sp * t
            if yy < FEET + 40:
                d.rectangle([dx - sz, yy - sz, dx + sz, yy + sz], fill=(130, 110, 150), outline=INK, width=5)
            else:
                d.rectangle([dx - sz, FEET + 40 - sz / 2, dx + sz, FEET + 40 + sz / 2], fill=(130, 110, 150), outline=INK, width=5)
    z, fx, fy = 1.0, W / 2, 1000
    if cam == "zoom-in": z = 1.0 + 0.14 * p
    elif cam == "zoom-out": z = 1.14 - 0.14 * p
    elif cam == "dekat" and focus in heads:
        z = 1.0 + 0.45 * ease(t / 0.5); fx, fy = heads[focus][0], heads[focus][1] + 260
    if z > 1.001:
        cw, chh = W / z, H / z
        lx, ty = clamp(fx - cw / 2, 0, W - cw), clamp(fy - chh / 2, 0, H - chh)
        frame = frame.crop((int(lx), int(ty), int(lx + cw), int(ty + chh))).resize((W, H), Image.BILINEAR)
        d = ImageDraw.Draw(frame, "RGBA")
    if ef in ("guncang", "puing") and t < 0.9:
        off = int(math.sin(t * 60) * 26 * (1 - t / 0.9))
        frame = Image.fromarray(np.roll(np.asarray(frame), off, axis=1))
        d = ImageDraw.Draw(frame, "RGBA")
    if ef == "kilat" and t < 0.25:
        d.rectangle([0, 0, W, H], fill=(255, 255, 255, int(220 * (1 - t / 0.25))))
    draw_caption(d, chunks, t, dur)
    return frame.convert("RGB")

# ---------------------------------------------------------------- orkestrasi
def load_sb(path):
    path = os.path.abspath(path)
    sb = json.load(open(path, encoding="utf-8"))
    sb["_dir"] = os.path.dirname(path)
    return sb

def resolve_voice(sb):
    v = sb.get("voice")
    if not v: return None
    for c in (v, os.path.join(sb["_dir"], v)):
        if os.path.exists(c): return c
    return None

def ensure_durations(sb, tmp=None):
    """Pastikan setiap scene punya `durasi`. Kembalikan (voice_path|None, klip_per_scene)."""
    scenes = sb["scenes"]
    voice = resolve_voice(sb)
    clips = [None] * len(scenes)
    has = all("durasi" in s for s in scenes)
    if voice and not has:
        va = load_audio(voice)
        wc = [max(len(s["narasi"].split()), 1) for s in scenes]
        for s, w in zip(scenes, wc): s["durasi"] = len(va) / SR * w / sum(wc)
    elif not voice and not has:
        if sb.get("tts", "auto") != "none" and tmp:
            for i, s in enumerate(scenes):
                p = tts(s["narasi"], os.path.join(tmp, f"v{i}"), sb.get("suara", "id-ID-ArdiNeural"), sb.get("bahasa", "id"))
                if p:
                    clips[i] = load_audio(p); s["durasi"] = len(clips[i]) / SR + 0.25
        for s in scenes:
            s.setdefault("durasi", max(len(s["narasi"].split()) / 2.7 + 0.4, 2.0))
    return voice, clips

def mix_audio(sb, tmp, voice, clips):
    """Campur musik + suara + sfx jadi satu WAV. Kembalikan (path_wav, total_detik)."""
    scenes = sb["scenes"]
    total = sum(s["durasi"] for s in scenes)
    buf = np.zeros(int(total * SR) + SR, np.float32)
    has_voice = bool(voice) or any(c is not None for c in clips)
    if sb.get("musik", True):
        add(buf, music(total) * (0.55 if has_voice else 1.0), 0)
    if sb.get("sfx"):
        from . import sfx as SFX
        add(buf, SFX.render(sb) * (0.8 if has_voice else 1.0), 0)
    if voice: add(buf, load_audio(voice), 0)
    t0 = 0.0
    for i, s in enumerate(scenes):
        if clips[i] is not None: add(buf, clips[i], t0 + 0.05)
        if i > 0 and not sb.get("sfx"): add(buf, sfx("whoosh") * 0.6, t0 - 0.15)
        if s.get("bubble") and not sb.get("sfx"): add(buf, sfx("pop"), t0 + s["durasi"] * s["bubble"].get("mulai", 0.15))
        if s.get("efek") in ("guncang", "puing"): add(buf, sfx("boom"), t0 + 0.1)
        if s.get("efek") == "kilat": add(buf, sfx("ding"), t0 + s.get("kilatT", 0) * s["durasi"] + 0.05)
        t0 += s["durasi"]
    buf = np.tanh(buf * 1.1) * 0.9
    wav = os.path.join(tmp, "mix.wav")
    with wave.open(wav, "wb") as wf:
        wf.setnchannels(1); wf.setsampwidth(2); wf.setframerate(SR)
        wf.writeframes((buf[:int(total * SR)] * 32767).astype(np.int16).tobytes())
    return wav, total

def render_video(sb_path, out):
    sb = load_sb(sb_path)
    scenes = sb["scenes"]
    tmp = tempfile.mkdtemp()
    voice, clips = ensure_durations(sb, tmp)
    wav, total = mix_audio(sb, tmp, voice, clips)
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    cmd = ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
           "-i", wav, "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", out]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    debris = make_debris()
    for si, s in enumerate(scenes):
        for fi in range(int(round(s["durasi"] * FPS))):
            proc.stdin.write(frame_at(sb, si, fi / FPS, debris).tobytes())
        print(f"scene {si + 1}/{len(scenes)} ok ({s['durasi']:.1f}s)", flush=True)
    proc.stdin.close(); proc.wait()
    shutil.rmtree(tmp, ignore_errors=True)
    print(f"Selesai: {out} ({total:.1f} detik)")

def render_frame(sb_path, scene, t, out):
    sb = load_sb(sb_path)
    ensure_durations(sb)
    frame_at(sb, scene - 1, t).save(out)
    print(f"tulis {out}")

def render_sheet(sb_path, out, cols=5):
    """Contact sheet: satu frame per scene (diambil ±65% durasi scene, saat aksi sudah terlihat)."""
    sb = load_sb(sb_path)
    ensure_durations(sb)
    n = len(sb["scenes"]); tw, th = 270, 480
    rows = (n + cols - 1) // cols
    sheet = Image.new("RGB", (cols * tw, rows * th), (20, 18, 36))
    for i in range(n):
        im = frame_at(sb, i, sb["scenes"][i]["durasi"] * 0.65).resize((tw, th), Image.LANCZOS)
        sheet.paste(im, ((i % cols) * tw, (i // cols) * th))
    sheet.save(out); print(f"tulis {out}")

def main(argv=None):
    a = argv if argv is not None else sys.argv[1:]
    try:
        if a[0] == "video": return render_video(a[1], a[2] if len(a) > 2 else "out/video.mp4") or 0
        if a[0] == "frame": return render_frame(a[1], int(a[2]), float(a[3]), a[4]) or 0
        if a[0] == "sheet": return render_sheet(a[1], a[2]) or 0
    except IndexError:
        pass
    print(__doc__); return 2

if __name__ == "__main__":
    sys.exit(main())
