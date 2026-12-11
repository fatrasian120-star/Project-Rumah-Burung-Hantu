"""Pembantu tes: tes TIDAK terikat ke satu cerita. Semuanya memakai cerita TERBARU (folder stories/NNN-* bernomor tertinggi),
jadi saat cerita baru ditambahkan, tes otomatis berpindah ke sana."""
import json
import pathlib

ROOT = pathlib.Path(__file__).parent.parent


def terbaru():
    ds = sorted(d for d in (ROOT / "stories").iterdir() if (d / "naskah.md").exists() and (d / "storyboard.json").exists())
    assert ds, "belum ada cerita di stories/"
    return ds[-1]


def bangun_sb(d):
    """Storyboard dari sumbernya: adegan.json (bila ada) atau otomatis dari naskah.md + tokoh.json."""
    from engine import naskah, storyboard as S
    n = naskah.parse(d / "naskah.md"); tk = json.loads((d / "tokoh.json").read_text(encoding="utf-8")) if (d / "tokoh.json").exists() else {}
    if (d / "adegan.json").exists():
        return S.dari_adegan(n, json.loads((d / "adegan.json").read_text(encoding="utf-8")), {**S.DEFAULT, **tk})
    return S.build(n, tk)
