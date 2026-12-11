"""Siapkan render paralel di GitHub Actions.

  python -m engine.siapkan [stories/NNN-slug] [--fps 30] [--chunk 126]   # tanpa argumen = cerita TERBARU; cerita lama ditolak

Menulis:
  out/sb_env.json  storyboard + envelope mulut (lip-sync) dari suara/narasi.wav
  out/matriks.json {"include":[{"id":"00","a":0,"b":126}, ...]} potongan frame global untuk matrix job
Bila dijalankan di Actions, juga menulis `matriks=` ke $GITHUB_OUTPUT.
"""
import argparse
import json
import math
import os
from pathlib import Path

from . import render3d


def terbaru(root=Path("stories")):
    """Cerita terbaru = folder stories/NNN-* bernomor tertinggi yang punya storyboard.json."""
    ds = sorted(x for x in root.iterdir() if (x / "storyboard.json").exists())
    if not ds: raise SystemExit("tidak ada cerita di stories/")
    return ds[-1]


def main(argv=None):
    ap = argparse.ArgumentParser(); ap.add_argument("cerita", nargs="?", default=""); ap.add_argument("--fps", type=int, default=30); ap.add_argument("--chunk", type=int, default=126)
    ap.add_argument("--pilih", action="store_true", help="hanya tentukan cerita yang dirender lalu keluar"); ap.add_argument("--izinkan-lama", action="store_true")
    a = ap.parse_args(argv); baru = terbaru(); cerita = Path(a.cerita) if a.cerita else baru
    if cerita.resolve() != baru.resolve() and not a.izinkan_lama:
        raise SystemExit(f"{cerita} bukan cerita terbaru ({baru}). Cerita lama sengaja tidak ikut dirender (pakai --izinkan-lama bila memang perlu).")
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as f: f.write(f"cerita={cerita.as_posix()}\n")
    if a.pilih: print(cerita.as_posix()); return 0
    d = cerita; sb = json.loads((d / "storyboard.json").read_text(encoding="utf-8"))
    if sb.get("voice"):
        v = d / sb["voice"]
        if v.exists(): sb["env"] = render3d.envelope(str(v))
    out = Path("out"); out.mkdir(exist_ok=True); (out / "sb_env.json").write_text(json.dumps(sb), encoding="utf-8")
    total = sum(round(s["durasi"] * a.fps) for s in sb["scenes"]); n = max(1, math.ceil(total / a.chunk)); size = math.ceil(total / n)
    inc = [{"id": f"{i:02d}", "a": i * size, "b": min(total, (i + 1) * size)} for i in range(n) if i * size < total]
    m = json.dumps({"include": inc}); (out / "matriks.json").write_text(m, encoding="utf-8")
    print(f"{total} frame @ {a.fps} fps -> {len(inc)} potongan (±{size} frame)")
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as f: f.write(f"matriks={m}\ntotal={total}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
