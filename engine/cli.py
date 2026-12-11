"""Pintu masuk tunggal: python -m engine.cli <perintah>

Langkah yang sudah ada:  ide, sinkron, validasi, storyboard, cek-storyboard, suara, render (2D), render3d, frame, sheet, qa, paket
"""
import sys
from pathlib import Path
from . import ide, naskah, storyboard, suara, render, render3d, qa, paket, sinkron, sfx as sfxmod, selaras, siapkan


def main():
    if len(sys.argv) < 2:
        print(__doc__); return 2
    cmd, rest = sys.argv[1], sys.argv[2:]
    if cmd == "ide": return ide.main(rest) or 0
    if cmd == "validasi": return naskah.main(rest)
    if cmd == "storyboard": return storyboard.main(rest)
    if cmd == "cek-storyboard": return storyboard.main(["cek"] + rest)
    if cmd == "suara": return suara.main(rest)
    if cmd in ("render", "frame", "sheet"):
        d = Path(rest[0]); sbp = str(d / "storyboard.json")
        out = Path("out"); out.mkdir(exist_ok=True)
        if cmd == "render": return render.main(["video", sbp, str(out / (d.name + ".mp4"))])
        if cmd == "sheet": return render.main(["sheet", sbp, str(out / (d.name + "-sheet.png"))])
        return render.main(["frame", sbp, rest[1], rest[2], str(out / f"{d.name}-s{rest[1]}.png")])
    if cmd == "render3d": return render3d.main(rest)
    if cmd == "sinkron": return sinkron.main(rest)
    if cmd == "sfx": return sfxmod.main(rest)
    if cmd == "selaras": return selaras.main(rest)
    if cmd == "siapkan": return siapkan.main(rest)
    if cmd == "qa": return qa.main(rest)
    if cmd == "paket": return paket.main(rest)
    print(f"perintah '{cmd}' belum tersedia (lihat docs/ROADMAP.md)"); return 2


if __name__ == "__main__":
    sys.exit(main())
