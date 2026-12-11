"""Langkah 6 — QA otomatis sebelum upload.

Pakai:  python -m engine.cli qa stories/NNN-slug [video.mp4]
Keluaran: stories/NNN-slug/qa.md + qa.json. Kode keluar 1 jika ada GAGAL.
Tingkat: GAGAL (jangan upload), PERINGATAN (periksa manual), OK.
"""
import json, re, subprocess, sys
from pathlib import Path
from . import naskah


def _run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)


def cek_naskah(story):
    r = []
    p = story / "naskah.md"
    n = naskah.parse(p)
    err, warn = naskah.validate(n)
    r += [("GAGAL", f"naskah: {e}") for e in err] + [("PERINGATAN", f"naskah: {w}") for w in warn]
    txt = re.sub(r"^#.*$", "", p.read_text(encoding="utf-8"), flags=re.M).replace("**", "")
    w = len(txt.split())
    r.append(("OK" if 130 <= w <= 240 else "PERINGATAN", f"jumlah kata naskah {w} (target 130-240)"))
    return r


def cek_fakta(story):
    f = story / "fakta.md"
    if not f.exists(): return [("GAGAL", "fakta.md tidak ada")]
    r = []
    for line in f.read_text(encoding="utf-8").splitlines():
        if line.startswith("|") and "PERLU" in line.upper():
            r.append(("GAGAL", "fakta belum terverifikasi: " + line.split("|")[1].strip()))
    return r or [("OK", "semua klaim di fakta.md terverifikasi")]


def cek_storyboard(story):
    sb = json.loads((story / "storyboard.json").read_text(encoding="utf-8"))
    sc = sb["scenes"]; r = []
    for s in sc: s.setdefault("durasi", max(len(s["narasi"].split()) / 2.7 + 0.4, 2.0))
    tot = sum(s["durasi"] for s in sc)
    r.append(("OK" if 30 <= tot <= 100 else "PERINGATAN", f"durasi {tot:.1f} dtk (target 30-100)"))
    pendek = [i + 1 for i, s in enumerate(sc) if s.get("durasi", 0) < 1.5]
    panjang = [i + 1 for i, s in enumerate(sc) if s.get("durasi", 0) > 8]
    if pendek: r.append(("PERINGATAN", f"scene terlalu pendek: {pendek}"))
    if panjang: r.append(("PERINGATAN", f"scene terlalu panjang: {panjang}"))
    kam = [s.get("kamera") for s in sc]
    if any(a == b for a, b in zip(kam, kam[1:])): r.append(("PERINGATAN", "ada dua scene berurutan dengan kamera sama"))
    if not any(s.get("kartu") for s in sc): r.append(("PERINGATAN", "tidak ada kartu infografik"))
    if sb.get("voice"):
        r.append(("OK" if (story / sb["voice"]).exists() else "GAGAL", f"file suara {sb['voice']}"))
    else:
        r.append(("PERINGATAN", "tanpa suara narasi (rekam voiceover / pasang edge-tts)"))
    return r


def cek_video(video, total):
    r = []
    j = json.loads(_run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(video)]).stdout or "{}")
    vs = next((s for s in j.get("streams", []) if s["codec_type"] == "video"), None)
    au = next((s for s in j.get("streams", []) if s["codec_type"] == "audio"), None)
    if not vs: return [("GAGAL", "tidak ada stream video")]
    fps = eval(vs["r_frame_rate"]) if "/" in vs["r_frame_rate"] else float(vs["r_frame_rate"])
    r.append(("OK" if (vs["width"], vs["height"]) == (1080, 1920) else "GAGAL", f"resolusi {vs['width']}x{vs['height']} (harus 1080x1920)"))
    r.append(("OK" if abs(fps - 30) < .5 else "PERINGATAN", f"fps {fps:.1f}"))
    r.append(("OK" if vs["codec_name"] == "h264" else "PERINGATAN", f"codec {vs['codec_name']}"))
    d = float(j["format"]["duration"])
    r.append(("OK" if total is None or abs(d - total) < 1.0 else "PERINGATAN", f"durasi video {d:.1f} dtk (storyboard {total and round(total, 1)})"))
    if not au: r.append(("GAGAL", "tidak ada audio")); 
    else:
        m = _run(["ffmpeg", "-v", "info", "-i", str(video), "-af", "volumedetect", "-vn", "-f", "null", "-"]).stderr
        mm = re.search(r"mean_volume: (-?[\d.]+)", m)
        if mm:
            v = float(mm.group(1)); r.append(("OK" if v > -40 else "GAGAL", f"volume rata-rata {v} dB (sunyi bila < -40)"))
    b = _run(["ffmpeg", "-v", "info", "-i", str(video), "-vf", "blackdetect=d=0.4:pix_th=0.12", "-an", "-f", "null", "-"]).stderr
    bl = re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", b)
    r.append(("OK" if not bl else "GAGAL", "tidak ada frame hitam" if not bl else f"frame hitam: {bl[:3]}"))
    f = _run(["ffmpeg", "-v", "info", "-i", str(video), "-vf", "freezedetect=n=-60dB:d=2.5", "-an", "-f", "null", "-"]).stderr
    fz = re.findall(r"freeze_start: ([\d.]+)", f)
    r.append(("OK" if not fz else "PERINGATAN", "tidak ada gambar membeku >2,5 dtk" if not fz else f"gambar beku mulai di dtk {fz[:3]}"))
    return r


def jalankan(story, video=None):
    story = Path(story); hasil = {}
    hasil["naskah"] = cek_naskah(story); hasil["fakta"] = cek_fakta(story)
    hasil["storyboard"] = cek_storyboard(story)
    sb = json.loads((story / "storyboard.json").read_text(encoding="utf-8"))
    total = sum(s.get("durasi") or max(len(s["narasi"].split()) / 2.7 + 0.4, 2.0) for s in sb["scenes"])
    video = Path(video) if video else Path("out") / (story.name + ".mp4")
    hasil["video"] = cek_video(video, total) if video.exists() else [("PERINGATAN", f"video {video} belum ada (render dulu)")]
    gagal = sum(1 for v in hasil.values() for t, _ in v if t == "GAGAL")
    warn = sum(1 for v in hasil.values() for t, _ in v if t == "PERINGATAN")
    md = [f"# QA — {story.name}", "", f"**{'LOLOS' if not gagal else 'GAGAL'}** · {gagal} gagal · {warn} peringatan", ""]
    for k, v in hasil.items():
        md.append(f"## {k}"); md += [f"- [{t}] {m}" for t, m in v]; md.append("")
    (story / "qa.md").write_text("\n".join(md), encoding="utf-8")
    (story / "qa.json").write_text(json.dumps({"gagal": gagal, "peringatan": warn, "hasil": hasil}, ensure_ascii=False, indent=2), encoding="utf-8")
    return gagal, warn, "\n".join(md)


def main(argv):
    if not argv: print(__doc__); return 2
    g, w, md = jalankan(argv[0], argv[1] if len(argv) > 1 else None)
    print(md); return 1 if g else 0
