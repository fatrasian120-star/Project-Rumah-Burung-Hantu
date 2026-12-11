"""Langkah 4: suara narasi -> suara/ + manifest.json, durasi scene ditulis ke storyboard.json.

Prioritas sumber suara (yang pertama ditemukan dipakai):
  1. suara/01.*, 02.* ... satu file per scene (rekaman sendiri / hasil edit)   -> mode "per-scene"
  2. suara/voice.(wav|mp3|m4a|ogg) satu file untuk seluruh video              -> mode "satu-file"
  3. TTS otomatis: edge-tts (online), lalu espeak-ng (offline)                 -> mode "tts"
  4. tanpa suara: durasi dari jumlah kata                                      -> mode "tanpa-suara"
Selalu dibuat suara/naskah-rekam.txt (teks per scene + target detik) untuk merekam sendiri.
"""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

EXT = (".wav", ".mp3", ".m4a", ".ogg", ".aac", ".flac")
PAD = 0.25          # jeda akhir tiap scene (detik)
WPS = 2.7           # kata per detik untuk estimasi


def dur(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                       capture_output=True, text=True)
    return float(r.stdout.strip())


def bersih(t):
    """Teks untuk TTS: tanpa penanda markup dan tanda kutip."""
    return re.sub(r'["“”*]', "", t).strip()


def est(t):
    return max(len(t.split()) / WPS + 0.4, 2.0)


def cari_per_scene(sd, n):
    fs = []
    for i in range(1, n + 1):
        f = next((p for p in sorted(sd.glob(f"{i:02d}.*")) if p.suffix.lower() in EXT), None)
        if not f: return None
        fs.append(f)
    return fs


def jeda(path, db=-32, d=0.22):
    """Titik tengah tiap jeda (detik) pada file suara, lewat ffmpeg silencedetect."""
    r = subprocess.run(["ffmpeg", "-v", "info", "-i", str(path), "-af", f"silencedetect=n={db}dB:d={d}", "-f", "null", "-"],
                       capture_output=True, text=True).stderr
    st = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", r)]
    en = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", r)]
    return [(a + b) / 2 for a, b in zip(st, en)]


def batas_scene(path, kata, total, tol=1.4):
    """Perkirakan batas antar scene dari jumlah kata, lalu tempelkan ke jeda terdekat di rekaman."""
    pts = jeda(path); cum = 0; out = [0.0]
    for w in kata[:-1]:
        cum += w; t = total * cum / sum(kata)
        near = [p for p in pts if abs(p - t) <= tol and p > out[-1] + 1.0]
        out.append(min(near, key=lambda p: abs(p - t)) if near else t)
    out.append(total)
    return out


def cari_satu(sd):
    return next((p for p in sorted(sd.glob("voice.*")) if p.suffix.lower() in EXT), None)


def tts(teks, base, voice, lang="id"):
    if shutil.which("edge-tts"):
        p = Path(str(base) + ".mp3")
        r = subprocess.run(["edge-tts", "--voice", voice, "--rate", "+12%", "--text", bersih(teks),
                            "--write-media", str(p)], capture_output=True)
        if r.returncode == 0 and p.exists() and p.stat().st_size > 1000: return p
    for eng in ("espeak-ng", "espeak"):
        if shutil.which(eng):
            p = Path(str(base) + ".wav")
            subprocess.run([eng, "-v", lang, "-s", "170", "-w", str(p), bersih(teks)], capture_output=True)
            if p.exists() and p.stat().st_size > 1000: return p
    return None


def gabung(clips, durs, out):
    """Gabungkan klip per scene jadi satu wav; tiap klip di-pad hingga durasi scene-nya."""
    tmp = out.parent / "_pad"; tmp.mkdir(exist_ok=True)
    lines = []
    for i, (c, d) in enumerate(zip(clips, durs), 1):
        w = tmp / f"{i:02d}.wav"
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(c), "-ar", "44100", "-ac", "1",
                        "-af", f"adelay=50|50,apad=whole_dur={d:.3f}", "-t", f"{d:.3f}", str(w)], check=True)
        lines.append(f"file '{w.resolve()}'")
    lst = tmp / "list.txt"; lst.write_text("\n".join(lines), encoding="utf-8")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(lst),
                    "-c", "copy", str(out)], check=True)
    shutil.rmtree(tmp, ignore_errors=True)


def buat(story, mode="auto"):
    story = Path(story)
    sbp = story / "storyboard.json"
    sb = json.loads(sbp.read_text(encoding="utf-8"))
    sc = sb["scenes"]
    sd = story / "suara"; sd.mkdir(exist_ok=True)

    (sd / "naskah-rekam.txt").write_text(
        "\n\n".join(f"[{i:02d}] ~{est(s['narasi']):.0f} dtk  -> simpan sebagai suara/{i:02d}.wav\n{bersih(s['narasi'])}"
                    for i, s in enumerate(sc, 1)), encoding="utf-8")

    per = cari_per_scene(sd, len(sc)) if mode in ("auto", "per-scene") else None
    one = cari_satu(sd) if mode in ("auto", "satu-file") and not per else None
    man = {"mode": None, "scenes": []}

    if per:
        man["mode"] = "per-scene"
        d = [dur(f) + PAD for f in per]
        gabung(per, d, sd / "narasi.wav")
        man["scenes"] = [{"i": i, "file": f.name, "durasi": round(x, 3)} for i, (f, x) in enumerate(zip(per, d), 1)]
        sb["voice"] = "suara/narasi.wav"
    elif one:
        man["mode"] = "satu-file"
        total = dur(one)
        wc = [max(len(s["narasi"].split()), 1) for s in sc]
        b = batas_scene(one, wc, total)
        d = [b[i + 1] - b[i] for i in range(len(wc))]
        man["scenes"] = [{"i": i, "file": one.name, "durasi": round(x, 3)} for i, x in enumerate(d, 1)]
        sb["voice"] = f"suara/{one.name}"
    else:
        clips = []
        if mode in ("auto", "tts") and sb.get("tts", "auto") != "none":
            for i, s in enumerate(sc, 1):
                clips.append(tts(s["narasi"], sd / f"tts{i:02d}", sb.get("suara", "id-ID-ArdiNeural"), sb.get("bahasa", "id")))
        if clips and all(clips):
            man["mode"] = "tts"
            d = [dur(c) + PAD for c in clips]
            gabung(clips, d, sd / "narasi.wav")
            man["scenes"] = [{"i": i, "file": c.name, "durasi": round(x, 3)} for i, (c, x) in enumerate(zip(clips, d), 1)]
            sb["voice"] = "suara/narasi.wav"
        else:
            man["mode"] = "tanpa-suara"
            d = [est(s["narasi"]) for s in sc]
            man["scenes"] = [{"i": i, "file": None, "durasi": round(x, 3)} for i, x in enumerate(d, 1)]
            sb.pop("voice", None)

    for s, x in zip(sc, d): s["durasi"] = round(x, 3)
    sb["tts"] = "none"  # suara sudah ditangani di langkah ini; renderer cukup membaca voice + durasi
    sbp.write_text(json.dumps(sb, ensure_ascii=False, indent=2), encoding="utf-8")
    man["total"] = round(sum(d), 2)
    (sd / "manifest.json").write_text(json.dumps(man, ensure_ascii=False, indent=2), encoding="utf-8")
    return man


def main(argv=None):
    a = argv if argv is not None else sys.argv[1:]
    if not a:
        print("pakai: engine.cli suara stories/NNN-slug [auto|tts|per-scene|satu-file|tanpa]"); return 2
    mode = a[1] if len(a) > 1 else "auto"
    if mode == "tanpa": mode = "tidak-ada"
    m = buat(a[0], mode)
    print(f"mode: {m['mode']}, {len(m['scenes'])} scene, total {m['total']} dtk")
    if m["mode"] == "tanpa-suara":
        print("  Tidak ada suara. Tidak ada TTS terpasang/terjangkau. Rekam sendiri: lihat suara/naskah-rekam.txt,")
        print("  simpan 01.wav, 02.wav ... lalu jalankan perintah ini lagi. (atau pip install edge-tts)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
