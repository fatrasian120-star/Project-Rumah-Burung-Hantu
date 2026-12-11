"""Langkah 7 — paket upload.

Pakai:  python -m engine.cli paket stories/NNN-slug [video.mp4]
Keluaran: out/upload-NNN-slug/{video.mp4, thumbnail.jpg, judul.txt, deskripsi.txt, hashtag.txt, sumber.txt, checklist.md}
Menolak membuat paket jika QA (langkah 6) GAGAL, kecuali --paksa.
"""
import json, re, shutil, subprocess, sys
from pathlib import Path
from . import qa

TAG_DASAR = ["#shorts", "#ceritaanimasi", "#faktaunik", "#kisahnyata"]


def baca_ide(story):
    t = (story / "ide.md").read_text(encoding="utf-8") if (story / "ide.md").exists() else ""
    g = lambda k: (re.search(rf"\*\*{k}:\*\*\s*(.+)", t) or [None, ""])[1].strip()
    return {"judul": g("Judul kerja"), "tokoh": g("Tokoh ditertawakan"), "aksi": g("Aksi yang tampak konyol"), "twist": g("Twist"), "angka": g("Angka tepat")}


def judul(ide, tema):
    a = ide["judul"] or "Cerita Unik"
    return [a[:95],
            f"Semua Menertawakannya, Sampai Ini Terbukti ({tema})"[:95],
            "Awalnya Ditertawakan Satu Kampung. Akhirnya?"[:95]]


def sumber(story):
    f = story / "fakta.md"; urls = []
    if f.exists():
        for u in re.findall(r"https?://[^\s|)]+", f.read_text(encoding="utf-8")):
            if u not in urls: urls.append(u)
    return urls


def thumbnail(video, sb, out):
    t0, t = 0.0, 1.0
    for s in sb["scenes"]:
        d = s.get("durasi") or max(len(s["narasi"].split()) / 2.7 + 0.4, 2.0)
        if s.get("kartu"): t = t0 + min(1.2, d * .5); break
        t0 += d
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", f"{t:.2f}", "-i", str(video), "-frames:v", "1", "-q:v", "2", str(out)], check=True)


def buat(story, video=None, paksa=False):
    story = Path(story)
    video = Path(video) if video else Path("out") / (story.name + ".mp4")
    if not video.exists(): raise SystemExit(f"video {video} belum ada. Render dulu (render3d).")
    gagal, warn, _ = qa.jalankan(story, video)
    if gagal and not paksa: raise SystemExit(f"QA GAGAL ({gagal}). Lihat {story}/qa.md atau pakai --paksa.")
    sb = json.loads((story / "storyboard.json").read_text(encoding="utf-8"))
    ide = baca_ide(story); d = Path("out") / f"upload-{story.name}"; d.mkdir(parents=True, exist_ok=True)
    shutil.copy(video, d / "video.mp4"); thumbnail(video, sb, d / "thumbnail.jpg")
    tema = story.name.split("-", 1)[-1].replace("-", " ")
    (d / "judul.txt").write_text("\n".join(f"{i}. {j}" for i, j in enumerate(judul(ide, tema), 1)), encoding="utf-8")
    src = sumber(story)
    desk = [ide["twist"] or ide["judul"], "",
            "Kisah ini adalah dramatisasi untuk hiburan dan edukasi. Tokoh dan dialog fiktif; faktanya mengacu pada sumber di bawah.",
            "Visual dan animasi dibuat dengan alat AI/komputer.", "", "Sumber:"] + [f"- {u}" for u in src]
    (d / "deskripsi.txt").write_text("\n".join(desk), encoding="utf-8")
    tags = TAG_DASAR + ["#" + w for w in re.findall(r"[a-z]{4,}", tema.lower())[:2]]
    (d / "hashtag.txt").write_text(" ".join(dict.fromkeys(tags)), encoding="utf-8")
    (d / "sumber.txt").write_text("\n".join(src), encoding="utf-8")
    cek = ["# Checklist sebelum upload", "", f"- [ ] QA: {gagal} gagal, {warn} peringatan (lihat stories/{story.name}/qa.md)",
           "- [ ] Tonton video penuh dengan suara", "- [ ] Pilih satu judul dari judul.txt", "- [ ] Di YouTube Studio: centang 'konten diubah/sintetis'",
           "- [ ] Buka tiap sumber di sumber.txt dan cocokkan angka", "- [ ] Pasang thumbnail.jpg (opsional untuk Shorts)"]
    (d / "checklist.md").write_text("\n".join(cek), encoding="utf-8")
    print(f"Paket siap: {d}"); return d


def main(argv):
    if not argv: print(__doc__); return 2
    paksa = "--paksa" in argv; a = [x for x in argv if x != "--paksa"]
    buat(a[0], a[1] if len(a) > 1 else None, paksa); return 0
