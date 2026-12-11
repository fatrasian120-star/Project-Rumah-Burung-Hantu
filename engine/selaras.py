"""Selaraskan satu berkas narasi (mis. hasil ElevenLabs) dengan adegan.

Cara kerja:
  1. Deteksi potongan bicara dari energi suara (jeda >= ~0.18 dtk memisahkan potongan).
  2. Tiap scene di adegan.json punya "bagian": daftar klausa (dipisah koma/titik di naskah). Jumlah seluruh bagian HARUS sama
     dengan jumlah potongan bicara; bila tidak, perintah berhenti dan menunjukkan selisihnya.
  3. Susun ulang jalur narasi: tiap scene = jeda awal + ucapannya + jeda akhir (bisa diatur per scene lewat "jeda"),
     sehingga durasi scene = panjang ucapan + napas visual. Hasil: suara/narasi.wav + suara/waktu.json
     (durasi scene, bagian bicara sebagai pecahan waktu scene, perkiraan waktu tiap kata).

Pakai:  python -m engine.selaras stories/NNN-slug suara/narasi-asli.mp3
"""
import json
import re
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

SR = 44100


def baca(path):
    tmp = Path(path).with_suffix(".tmp.wav")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(SR), str(tmp)], check=True)
    with wave.open(str(tmp), "rb") as w: a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
    tmp.unlink(); return a


def segmen(a, thr_db=-42, gabung=.18, hop=.01):
    h = int(hop * SR); n = len(a) // h
    db = 20 * np.log10(np.sqrt((a[:n * h].reshape(n, h) ** 2).mean(1)) + 1e-9); sp = db > thr_db; out = []; i = 0; g = int(gabung / hop)
    while i < n:
        if sp[i]:
            j = i
            while j < n and (sp[j] or sp[j + 1:j + 1 + g].any()): j += 1
            out.append((i * hop, j * hop)); i = j
        else: i += 1
    return out


def suku(kata):   # perkiraan jumlah suku kata (gugus vokal) sebagai bobot waktu ucap
    return max(1, len(re.findall(r"[aiueo]+", kata.lower()))) + (.5 if re.search(r"[,.:?!]$", kata) else 0)


def selaraskan(story, audio):
    story = Path(story); ad = json.loads((story / "adegan.json").read_text(encoding="utf-8")); a = baca(audio); sg = segmen(a)
    bag = [(i, b) for i, s in enumerate(ad["scenes"]) for b in s["bagian"]]
    if len(bag) != len(sg):
        raise SystemExit(f"GAGAL: {len(bag)} klausa di adegan.json tetapi {len(sg)} potongan bicara di audio. "
                         f"Potongan: {[(round(s, 2), round(e, 2)) for s, e in sg]}")
    out = []; waktu = []; t = 0.0; k = 0
    for i, s in enumerate(ad["scenes"]):
        nb = len(s["bagian"]); ss = sg[k:k + nb]; k += nb
        c0 = max(0.0, ss[0][0] - .06); c1 = min(len(a) / SR, ss[-1][1] + .10)
        lead = s.get("lead", .08 if i == 0 else .12); tail = s.get("jeda", .5 if i < len(ad["scenes"]) - 1 else 1.4)
        D = lead + (c1 - c0) + tail
        out += [np.zeros(int(lead * SR), np.float32), a[int(c0 * SR):int(c1 * SR)], np.zeros(int(tail * SR), np.float32)]
        parts = []; kata = []
        for txt, (s0, s1) in zip(s["bagian"], ss):
            m, e = (lead + s0 - c0) / D, (lead + s1 - c0) / D; parts.append({"teks": txt, "m": round(m, 4), "a": round(e, 4)})
            w = txt.split(); bobot = np.array([suku(x) for x in w]); cum = np.concatenate([[0], np.cumsum(bobot)]) / bobot.sum()
            for q, x in enumerate(w): kata.append([x, round(m + (e - m) * cum[q], 4), round(m + (e - m) * cum[q + 1], 4)])
        waktu.append({"durasi": round(D, 3), "mulai": round(t, 3), "bicara": parts, "kata": kata}); t += D
    sd = story / "suara"; sd.mkdir(exist_ok=True); buf = np.concatenate(out)
    with wave.open(str(sd / "narasi.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((buf * 32767).astype(np.int16).tobytes())
    (sd / "waktu.json").write_text(json.dumps({"total": round(t, 3), "scenes": waktu}, ensure_ascii=False, indent=1), encoding="utf-8")
    return t, waktu


def main(argv=None):
    a = argv if argv is not None else sys.argv[1:]
    if len(a) < 2: print("pakai: python -m engine.selaras stories/NNN-slug audio.mp3"); return 2
    t, w = selaraskan(a[0], a[1]); print(f"narasi diselaraskan: {len(w)} scene, total {t:.1f} dtk -> suara/narasi.wav, suara/waktu.json"); return 0


if __name__ == "__main__":
    sys.exit(main())
