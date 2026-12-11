import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))
from engine import naskah
from tests import _cerita as C

ROOT = C.ROOT


def test_semua_naskah_valid():
    files = list((ROOT / "stories").glob("*/naskah.md"))
    assert files
    for f in files:
        err, _ = naskah.validate(naskah.parse(f))
        assert not err, (f, err)


def test_beat_kosong_ditolak(tmp_path):
    p = tmp_path / "n.md"
    p.write_text("# x\n## 1. Hook\nhalo\n", encoding="utf-8")
    err, _ = naskah.validate(naskah.parse(p))
    assert any("kosong" in e for e in err)


def test_storyboard_valid_dan_bubble():
    from engine import storyboard as S
    sb = C.bangun_sb(C.terbaru())
    err, _ = S.validate(sb)
    assert not err, err
    assert 7 <= len(sb["scenes"]) <= 30
    assert any(s.get("bubble") for s in sb["scenes"])
    assert any(w.isupper() and len(w) > 2 for s in sb["scenes"] for w in s["narasi"].split())   # kata penekanan


def test_sinkron_narasi_visual_cerita_terbaru():
    from engine import sinkron
    err, _ = sinkron.cek(C.bangun_sb(C.terbaru()))
    assert not err, err


def test_kutipan_tidak_terpotong():
    from engine import storyboard as S
    s = S.sentences('Dia tertawa. "Ikan di sawah? Padimu dimakan!" Lalu pergi.')
    assert any(x.startswith('"Ikan di sawah?') or '"Ikan di sawah? Padimu dimakan!"' in x for x in s)


def _salin_cerita(tmp_path):
    import json, shutil
    d = tmp_path / "c"; d.mkdir(); T = C.terbaru()
    shutil.copy(T / "naskah.md", d / "naskah.md")
    sb = json.loads((T / "storyboard.json").read_text(encoding="utf-8"))
    for k in ("voice", "env"): sb.pop(k, None)
    for s in sb["scenes"]: s.pop("durasi", None); s.pop("bicara", None)
    (d / "storyboard.json").write_text(json.dumps(sb, ensure_ascii=False), encoding="utf-8")
    return d


def test_suara_tanpa_suara_pakai_estimasi(tmp_path, monkeypatch):
    import json
    from engine import suara
    monkeypatch.setattr(suara.shutil, "which", lambda x: None)  # tidak ada TTS
    d = _salin_cerita(tmp_path)
    m = suara.buat(d)
    assert m["mode"] == "tanpa-suara" and m["total"] > 40
    assert (d / "suara/naskah-rekam.txt").exists()
    sb = json.loads((d / "storyboard.json").read_text(encoding="utf-8"))
    assert all("durasi" in s for s in sb["scenes"]) and "voice" not in sb


def test_suara_per_scene_mengatur_durasi(tmp_path):
    import json, shutil, subprocess
    if not shutil.which("ffmpeg"):
        return
    from engine import suara
    d = _salin_cerita(tmp_path)
    n = len(json.loads((d / "storyboard.json").read_text(encoding="utf-8"))["scenes"])
    (d / "suara").mkdir()
    for i in range(1, n + 1):
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "sine=f=300:d=2",
                        str(d / f"suara/{i:02d}.wav")], check=True)
    m = suara.buat(d)
    assert m["mode"] == "per-scene"
    assert abs(m["total"] - n * (2 + suara.PAD)) < 0.5
    assert abs(suara.dur(d / "suara/narasi.wav") - m["total"]) < 0.3


def test_render_frame_ukuran_dan_set_sawah():
    from engine import render, storyboard as S
    sb = C.bangun_sb(C.terbaru())
    assert not S.validate(sb)[0]
    for s in sb["scenes"]: s["durasi"] = 3.0
    i = next(k for k, s in enumerate(sb["scenes"], 1) if s.get("bubble"))
    im = render.frame_at(sb, i, 1.2)  # scene dengan bubble
    assert im.size == (1080, 1920)
    assert sb["scenes"][0]["set"] == "sawah"
