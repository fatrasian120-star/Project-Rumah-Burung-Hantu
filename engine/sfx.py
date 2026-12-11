"""Efek suara & ambience sintetis (tanpa berkas luar), disusun OTOMATIS dari storyboard.

Setiap bunyi diturunkan dari apa yang tampil di scene (langkah kaki dari aktor yang berjalan, derit tali dari tiap
siklus tarikan, cicit tikus saat tikus hilang, dst), jadi bunyi tidak bisa melenceng dari visual.
Tambahan manual per scene lewat  "sfx": [{"j": "jerit", "t": 0.6, "v": 0.3}]  (t = pecahan durasi scene).

Pakai:  python -m engine.sfx stories/NNN-slug [keluar.wav]
"""
import json
import math
import sys
import wave
from pathlib import Path

import numpy as np
from scipy import signal

SR = 44100
RNG = np.random.default_rng(7)


# ------------------------------------------------------------------ alat dasar
def _t(d): return np.arange(int(d * SR)) / SR
def _noise(d, seed=None): return (np.random.default_rng(seed) if seed is not None else RNG).standard_normal(int(d * SR)).astype(np.float32)
def _lp(x, fc, o=2): return signal.sosfilt(signal.butter(o, fc, "low", fs=SR, output="sos"), x).astype(np.float32)
def _hp(x, fc, o=2): return signal.sosfilt(signal.butter(o, fc, "high", fs=SR, output="sos"), x).astype(np.float32)
def _bp(x, lo, hi, o=2): return signal.sosfilt(signal.butter(o, [lo, hi], "band", fs=SR, output="sos"), x).astype(np.float32)
def _env(n, a=.01, r=.1):
    e = np.ones(n, np.float32); na, nr = int(a * SR), int(r * SR)
    if na: e[:na] = np.linspace(0, 1, min(na, n))
    if nr: e[-nr:] *= np.linspace(1, 0, min(nr, n))
    return e
def _sine(f, d, ph=0): return np.sin(2 * np.pi * f * _t(d) + ph).astype(np.float32)


# ------------------------------------------------------------------ bunyi
def wind(d, lv=.12, seed=1):
    n = _lp(_noise(d, seed), 420, 2); m = .65 + .35 * np.sin(2 * np.pi * .13 * _t(d) + seed)
    return (n * m * lv * 3.2).astype(np.float32)

def crickets(d, lv=.07, dens=1.0, seed=2):
    out = np.zeros(int(d * SR), np.float32); rg = np.random.default_rng(seed); t = 0.0
    while t < d - .3:
        f = rg.uniform(4200, 5000); L = .09; tt = _t(L)
        for k in range(3):   # satu cengkerik: 3 denyut pendek
            seg = np.sin(2 * np.pi * f * tt) * (np.sin(np.pi * tt / L) ** 2) * lv
            st = int((t + k * .11) * SR); e = min(len(out), st + len(seg))
            if st < len(out): out[st:e] += seg[:e - st] * (.6 + .4 * rg.random())
        t += rg.uniform(.28, .75) / dens
    return out

def insects_day(d, lv=.03, seed=3):
    n = _bp(_noise(d, seed), 3000, 6500) * (.5 + .5 * np.sin(2 * np.pi * 7 * _t(d))) ** 2
    return (n * lv * 2).astype(np.float32)

def step(kind="tanah", v=1.0):
    d = .13; n = _noise(d); e = np.exp(-_t(d) * 38)
    thump = _lp(n, 160) * e * 1.3 + _sine(95, d) * np.exp(-_t(d) * 30) * .8
    grit = _hp(_bp(n, 1200, 5200), 900) * np.exp(-_t(d) * 55) * .35
    return (thump + grit).astype(np.float32) * .55 * v

def creak(d=.5, f0=330, v=1.0):   # derit tali/katrol yang lembut: nada rendah bergetar pelan (bukan gergaji kasar)
    t = _t(d); f = f0 * .62 * (1 + .10 * np.sin(np.pi * t / d)) + 5 * np.sin(2 * np.pi * 5.5 * t)
    ph = 2 * np.pi * np.cumsum(f) / SR
    w = np.sin(ph) + .38 * np.sin(2 * ph + .4) + .14 * np.sin(3 * ph + 1.1)
    w = _lp(w.astype(np.float32), 1100, 2) * (1 + .12 * np.sin(2 * np.pi * 9 * t))
    fib = _bp(_noise(d, 24), 250, 900) * .25
    env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 1.6
    return ((w * .16 + fib * .5) * env * v).astype(np.float32)

def rope_slide(d=.5, v=1.0):   # gesekan tali di tangan: desir rendah, tanpa desis tajam
    n = _bp(_noise(d, 5), 280, 1500) * (.65 + .35 * np.sin(2 * np.pi * 3.2 * _t(d)))
    env = np.sin(np.pi * np.clip(_t(d) / d, 0, 1)) ** 1.4; return (n * env * .13 * v).astype(np.float32)

def thunk(v=1.0):   # kayu terbentur
    d = .5; t = _t(d); return ((_sine(150, d) * np.exp(-t * 16) * .55 + _lp(_noise(d, 9), 520) * np.exp(-t * 28) * .35 + _sine(310, d) * np.exp(-t * 30) * .12) * v).astype(np.float32)

def tok(v=1.0):    # cakar menyentuh papan kayu
    d = .18; t = _t(d); return ((_sine(420, d) * np.exp(-t * 55) * .5 + _bp(_noise(d, 4), 800, 2500) * np.exp(-t * 70) * .5) * v).astype(np.float32)

def squeak(v=1.0, pitch=1.0):  # cicit tikus
    d = .16; t = _t(d); f = (2300 + 1100 * np.sin(np.pi * t / d)) * pitch; w = _lp(np.sin(2 * np.pi * np.cumsum(f) / SR).astype(np.float32), 3800, 2)
    return (w * _env(int(d * SR), .008, .07) * .15 * v).astype(np.float32)

def scurry(d, v=1.0):
    n = _bp(_noise(d, 11), 1400, 4800); m = (np.sin(2 * np.pi * 15 * _t(d)) > .3).astype(np.float32); m = _lp(m, 90); return (n * m * _env(len(n), .06, .1) * .09 * v).astype(np.float32)

def gnaw(d, v=1.0):
    n = _bp(_noise(d, 12), 700, 3400); m = (np.sin(2 * np.pi * 13 * _t(d)) > .55).astype(np.float32); m = _lp(m, 120); return (n * m * _env(len(n), .03, .08) * .22 * v).astype(np.float32)

def crack(v=1.0):   # batang padi patah
    d = .25; t = _t(d); return ((_bp(_noise(d, 13), 900, 5500) * np.exp(-t * 55) * .22 + _bp(_noise(d, 14), 200, 800) * np.exp(-t * 22) * .28) * v).astype(np.float32)

def rustle(d=.6, v=1.0):
    n = _hp(_noise(d, 15), 2200); m = .5 + .5 * np.sin(2 * np.pi * 9 * _t(d) + 1); return (n * m * _env(len(n), .1, .25) * .1 * v).astype(np.float32)

def flap(v=1.0):   # kepak sayap lembut
    d = .22; t = _t(d); return (_lp(_noise(d, int(RNG.integers(100))), 520) * np.sin(np.pi * t / d) ** 2 * .22 * v).astype(np.float32)

def hush(d, v=1.0):   # desis udara nyaris tak terdengar = "terbang tanpa suara"
    n = _bp(_noise(d, 16), 1800, 5000) * _env(int(d * SR), d * .45, d * .45); return (n * .035 * v).astype(np.float32)

def screech(v=1.0):  # jeritan serak burung hantu Tyto alba (bukan "hu-hu")
    d = 1.0; t = _t(d); f = 3000 * (1 - .25 * t / d) + 220 * np.sin(2 * np.pi * 38 * t)
    w = signal.sawtooth(2 * np.pi * np.cumsum(f) / SR).astype(np.float32) * .6 + _noise(d, 17) * .5
    w = _bp(w, 1500, 3800) * np.sin(np.pi * t / d) ** .8; return (w * .17 * v).astype(np.float32)

def tawa(d=1.6, v=1.0, f0=150):   # tawa "ha-ha-ha" sintetis sederhana (vokal /a/ berdenyut)
    t = _t(d); f = f0 * (1.15 - .25 * t / d) + 6 * np.sin(2 * np.pi * 5 * t)
    src = signal.sawtooth(2 * np.pi * np.cumsum(f) / SR).astype(np.float32)
    w = _bp(src, 600, 900) * 1.0 + _bp(src, 1000, 1400) * .7 + _bp(src, 2400, 2900) * .25
    burst = (np.sin(2 * np.pi * 5.2 * t - .6) > -.1).astype(np.float32); burst = _lp(burst, 40)
    w = w * burst + _hp(_noise(d, 18), 3000) * burst * .03
    return (w * _env(len(w), .02, .2) * .5 * v).astype(np.float32)

def swell(d=.5, v=1.0):  # sapuan lembut saat layar memudar ke hitam
    n = _lp(_noise(d, 19), 900) * np.linspace(0, 1, int(d * SR)) ** 2; return (n * .35 * v).astype(np.float32)

def shine(v=1.0):   # kilau saat layar memutih
    d = .9; t = _t(d); return ((_sine(1760, d) * .12 + _sine(2637, d) * .09 + _sine(3520, d) * .05) * np.exp(-t * 4.5) * v).astype(np.float32)

def whoosh(d=.5, v=1.0):
    n = _bp(_noise(d, 20), 250, 2600) * np.sin(np.pi * np.linspace(0, 1, int(d * SR))) ** 2; return (n * .3 * v).astype(np.float32)

def tsiu(v=1.0):   # iris menutup/membuka
    d = .6; t = _t(d); f = 500 + 1800 * (t / d) ** 2; return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / d) * .12 * v).astype(np.float32)

def pop(v=1.0):
    d = .13; t = _t(d); return (np.sin(2 * np.pi * (300 + 900 * t / d) * t) * np.exp(-t * 30) * .3 * v).astype(np.float32)

def chime(v=1.0):   # arpeggio naik: tanda hasil/panen
    out = np.zeros(int(1.6 * SR), np.float32)
    for i, f in enumerate([523.25, 659.25, 783.99, 1046.5]):
        n = (_sine(f, 1.2) + .35 * _sine(f * 2, 1.2)) * np.exp(-_t(1.2) * 3.2) * .16; s = int(i * .1 * SR); out[s:s + len(n)] += n[:len(out) - s]
    return out * v

def stamp(v=1.0):   # starburst muncul: hentakan + kilau
    d = .8; t = _t(d); return ((_sine(90, d) * np.exp(-t * 12) * .7 + _lp(_noise(d, 21), 500) * np.exp(-t * 14) * .5 + (_sine(2093, d) + _sine(3136, d) * .6) * np.exp(-t * 7) * .06) * v).astype(np.float32)

def plank(v=1.0):   # papan kayu beradu di bahu
    d = .3; t = _t(d); return ((_sine(230, d) * np.exp(-t * 26) * .5 + _bp(_noise(d, 22), 500, 1800) * np.exp(-t * 40) * .4) * v).astype(np.float32)

def feathers(v=1.0): return rustle(.45, v * .8)
def naik(d=1.1, v=1.0):
    n = _bp(_noise(d, 23), 200, 2500) * np.linspace(0, 1, int(d * SR)) ** 1.5 * _env(int(d * SR), .3, .05); return (n * .4 * v).astype(np.float32)


SIMPLE = {"jerit": screech, "chime": chime, "stamp": stamp, "rustle": rustle, "bulu": feathers, "thunk": thunk, "tok": tok, "pop": pop,
          "whoosh": whoosh, "shine": shine, "tsiu": tsiu, "swell": swell, "naik": naik, "papan": plank, "tawa": tawa, "cicit": squeak, "retak": crack}


# ------------------------------------------------------------------ penyusunan
def _bed(cahaya, d, seed):
    k = cahaya if isinstance(cahaya, str) else (cahaya.get("ke") if cahaya else "senja"); k = k or "senja"
    if k == "malam": return wind(d, .05, seed) + crickets(d, .085, 1.3, seed) + crickets(d, .05, .8, seed + 50)
    if k == "senja": return wind(d, .08, seed) + crickets(d, .045, .55, seed)
    if k == "pagi": return wind(d, .075, seed) + insects_day(d, .018, seed)
    return wind(d, .085, seed) + insects_day(d, .03, seed)


def eventlist(sb):
    """-> [(waktu_detik, fungsi/array, volume)]"""
    ev = []; t0 = 0.0
    for i, s in enumerate(sb["scenes"]):
        D = s["durasi"]; tr = s.get("transisi") or {}
        for key, at in (("masuk", t0 + .02), ("keluar", t0 + D - (tr.get("kdur", .3)))):
            kd = tr.get(key)
            if kd == "sapu": ev.append((at - (0 if key == "masuk" else .0), whoosh(.45), .8))
            elif kd == "hitam": ev.append((at if key == "keluar" else t0, swell(.4) if key == "keluar" else whoosh(.35, .5), .6))
            elif kd == "lebur" and key == "masuk": ev.append((t0 - .1, swell(.7), .3))
            elif kd == "putih": ev.append((at, shine(), .5))
            elif kd == "iris": ev.append((at, tsiu(), .8))
        for k in s.get("kartu", []):
            at = t0 + D * k.get("mulai", .15)
            ev.append((at, pop(), .8)); 
            if k.get("jenis") == "vs": ev.append((at + .22, pop(.8), .7)); ev.append((at + .45, pop(.7), .6))
        for p in s.get("props", []):
            j = p.get("jenis"); ks = p.get("kunci", [])
            if j == "teks": ev.append((t0 + D * p.get("mulai", .15), stamp(), .9)); ev.append((t0 + D * p.get("mulai", .15) + .3, chime(.8), .5))
            if j == "rubuha" and p.get("naik"):
                nk = p["naik"]; T = nk.get("T", 1.1)
                for c in range(nk.get("n", 4)):
                    ev.append((t0 + c * T + .03, creak(.58 * T, 300 + 18 * c), .8)); ev.append((t0 + c * T + .04, rope_slide(.55 * T), .9))
                arr = t0 + (nk.get("n", 4) - 1) * T + .55 * T
                ev.append((arr + .05, thunk(), .85)); ev.append((arr + .12, creak(.35, 250), .4))
            if j == "padi" and p.get("rebah") is not None: ev.append((t0 + D * p["rebah"], crack(), .8)); ev.append((t0 + D * p["rebah"] + .1, rustle(.5), .6))
            if j == "tikus":
                for q, (a, b) in enumerate(zip(ks, ks[1:] + [{"t": 1.0}])):
                    ta, tb = t0 + D * a["t"], t0 + D * b["t"]; m = a.get("mode")
                    if m == "lari" and tb - ta > .15: ev.append((ta, scurry(tb - ta), .9))
                    if m == "makan" and tb - ta > .15 and not (p.get("hilang") is not None and ta >= t0 + D * p["hilang"]): ev.append((ta, gnaw(min(tb - ta, D * (p.get("hilang", 1.0) - a["t"]) if p.get("hilang") else tb - ta)), .9))
                    if m == "kaget": ev.append((ta, squeak(1.0, 1.15), .9))
                if p.get("hilang") is not None: ev.append((t0 + D * p["hilang"] - .03, squeak(1.0, .95), 1.0)); ev.append((t0 + D * p["hilang"] + .02, thunk(.25), .5))
            if j == "hantu":
                senyap = p.get("senyap", True)   # burung hantu terbang tanpa suara (fakta naskah); kepak hanya jika senyap=false
                for a, b in zip(ks, ks[1:]):
                    ta, tb = t0 + D * a["t"], t0 + D * b["t"]; m = a.get("mode", "terbang")
                    if m in ("terbang", "mendarat") and tb - ta > .2:
                        if senyap: ev.append((ta, hush(tb - ta), 1.0))
                        else:
                            n = int((tb - ta) / .38)
                            for q in range(n): ev.append((ta + q * .38 + .05, flap(), .8))
                    if m == "sambar" and senyap: ev.append((ta, hush(tb - ta, 1.4), 1.0))
                    if b.get("mode") == "hinggap" and a.get("mode") in ("mendarat", "terbang", "sambar") and (a.get("mode") == "mendarat" or a.get("p", [0, 9, 0])[1] > 3): ev.append((tb, tok(), .9)); ev.append((tb - .15, flap(), .7))
        for a in s.get("aktor", []):
            x0, x1 = a.get("x", .5), a.get("jalan_ke", a.get("x", .5))
            if x1 != x0:
                ta = t0 + D * a.get("mulai", 0); L = D * a.get("lama", .85); dist = abs(x1 - x0) * 2.9; n = max(2, int(dist / .62))
                for q in range(n): ev.append((ta + L * (q + .5) / n, step(), .8 if a["id"] == "hero" else .7))
                if a.get("aksi") == "bahu_papan": 
                    for q in range(n // 2): ev.append((ta + L * (q * 2 + .6) / n, plank(.5), .6))
            for ak, st in ((a.get("aksi"), 0.0), (a.get("aksi_akhir"), (a.get("ganti", .6)) * D)):
                if ak in ("tertawa", "perut"): ev.append((t0 + st + .05, tawa(min(1.8, D - st), 1.0, 150 if a["id"] != "hero" else 190), .65))
                if ak == "periksa": ev.append((t0 + st + .1, rustle(.7), .9))
        for e in s.get("sfx", []): ev.append((t0 + D * e.get("t", 0), SIMPLE[e["j"]](), e.get("v", .6)))
        if s.get("hentak"): ev.append((t0 + D * s["hentak"]["t"], thunk(), .5))
        t0 += D
    return ev


def render(sb):
    total = sum(s["durasi"] for s in sb["scenes"]); buf = np.zeros(int(total * SR) + 3 * SR, np.float32); t0 = 0.0
    for i, s in enumerate(sb["scenes"]):   # ambience per scene, crossfade 0.4 dtk
        D = s["durasi"]; bed = _bed(s.get("cahaya"), D + .8, 10 + i); bed *= _env(len(bed), .4, .4); st = int(max(0, t0 - .4) * SR); buf[st:st + len(bed)] += bed[:len(buf) - st]; t0 += D
    for at, clip, v in eventlist(sb):
        st = int(max(0, at) * SR)
        if st >= len(buf): continue
        e = min(len(buf), st + len(clip)); buf[st:e] += clip[:e - st] * v
    buf = _lp(buf, 9500, 1)                       # buang desis frekuensi sangat tinggi
    buf = np.tanh(buf * 1.0)
    pk = float(np.abs(buf).max()) or 1.0; buf = buf * min(1.0, .85 / pk)
    return buf[:int(total * SR)]


def save(buf, path):
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1); wf.setsampwidth(2); wf.setframerate(SR); wf.writeframes((buf * 32767).astype(np.int16).tobytes())


def main(argv=None):
    a = argv if argv is not None else sys.argv[1:]
    if not a: print("pakai: python -m engine.sfx stories/NNN-slug [keluar.wav]"); return 2
    d = Path(a[0]); sb = json.loads((d / "storyboard.json").read_text(encoding="utf-8"))
    out = Path(a[1]) if len(a) > 1 else d / "suara" / "sfx.wav"; out.parent.mkdir(parents=True, exist_ok=True)
    buf = render(sb); save(buf, out); print(f"{len(eventlist(sb))} bunyi tersusun -> {out} ({len(buf) / SR:.1f} dtk)"); return 0


if __name__ == "__main__":
    sys.exit(main())
