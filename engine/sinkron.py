"""Penjaga sinkron narasi <-> visual (upgrade).

Aturan: apa pun yang DISEBUT narasi pada sebuah scene harus TERLIHAT / TERJADI pada scene itu
(aktor, gerakan, benda, cahaya, angka). Sebaliknya benda penting yang tampil harus disebut atau
jelas terkait narasi. Setiap pelanggaran = ERROR sehingga storyboard tidak lolos.

Pemakaian:  python -m engine.cli sinkron stories/NNN-slug
"""
import json
import re
import sys
from pathlib import Path


def _aksi(s):
    out = set()
    for a in s.get("aktor", []):
        out.add(a.get("aksi", "diam"))
        if a.get("aksi_akhir"): out.add(a["aksi_akhir"])
        if a.get("geleng"): out.add("geleng")
        if a.get("jalan_ke") is not None and a.get("jalan_ke") != a.get("x"): out.add("jalan")
    return out


def _props(s):
    return {p.get("jenis") for p in s.get("props", [])}


def _teks_kartu(s):
    t = []
    for k in s.get("kartu", []):
        t.append(json.dumps(k, ensure_ascii=False).lower())
    for p in s.get("props", []):
        if p.get("jenis") == "teks": t.append((str(p.get("teks", "")) + " " + str(p.get("sub", ""))).lower())
    return " ".join(t)


def _cahaya_akhir(s):
    c = s.get("cahaya")
    if c is None: return "senja"
    return c if isinstance(c, str) else c.get("ke")


def _cahaya_awal(s):
    c = s.get("cahaya")
    if c is None: return "senja"
    return c if isinstance(c, str) else c.get("dari")


# (pola di narasi) -> (deskripsi bukti, fungsi bukti(scene) -> bool)
ATURAN = [
    (r"\bburung hantu\b|\bhantu\b", "burung hantu muncul di layar (prop 'hantu' atau kartu)", lambda s: "hantu" in _props(s) or "hantu" in _teks_kartu(s)),
    (r"\btikus\b", "tikus terlihat (prop 'tikus' atau kartu)", lambda s: "tikus" in _props(s) or "tikus" in _teks_kartu(s) or "padi rebah" in _teks_kartu(s) or any(p.get("rebah") is not None or p.get("rebahPermanen") for p in s.get("props", []))),
    (r"\brumah (kayu|kecil|burung)|\bpintu kecil|\bkotak\b|\btiang\b", "rumah/tiang (prop 'rubuha') terlihat", lambda s: "rubuha" in _props(s)),
    (r"\bmengerek\b|\bmenarik tali\b", "aktor melakukan aksi 'tarik' (mengerek)", lambda s: "tarik" in _aksi(s)),
    (r"\btertawa\b|\bterbahak\b", "ada aktor tertawa/perut", lambda s: bool({"tertawa", "perut"} & _aksi(s))),
    (r"\bmemegangi perut\b", "aktor 'perut' (pegang perut)", lambda s: "perut" in _aksi(s)),
    (r"\bduduk\b", "aktor duduk/menanti", lambda s: bool({"duduk", "menanti"} & _aksi(s))),
    (r"\bberdiri\b", "aktor berdiri tegak (bukan duduk/jongkok)", lambda s: any(a.get("aksi") not in ("duduk", "menanti", "periksa", "jongkok", "jongkok_diam") for a in s.get("aktor", []))),
    (r"\bjongkok\b|\bmemeriksa\b", "aktor jongkok/periksa", lambda s: bool({"periksa", "jongkok", "jongkok_diam"} & _aksi(s))),
    (r"geleng", "aktor menggeleng", lambda s: "geleng" in _aksi(s)),
    (r"\bmemanggul\b|\bmemikul\b", "aktor memanggul (pikul/bahu/bahu_papan)", lambda s: bool({"pikul", "bahu", "bahu_papan"} & _aksi(s))),
    (r"\bsore\b", "cahaya senja/sore", lambda s: "senja" in (_cahaya_awal(s), _cahaya_akhir(s))),
    (r"\blewat\b|\bdatang\b|\bberjalan\b", "ada aktor yang berjalan (jalan_ke)", lambda s: "jalan" in _aksi(s)),
    (r"\bsenja\b", "cahaya senja", lambda s: _cahaya_awal(s) == "senja" or _cahaya_akhir(s) == "senja"),
    (r"\bpagi\b", "cahaya pagi", lambda s: "pagi" in (_cahaya_awal(s), _cahaya_akhir(s))),
    (r"\bmalam\b", "cahaya malam", lambda s: "malam" in (_cahaya_awal(s), _cahaya_akhir(s))),
    (r"\bhektare\b", "visual hektare (prop 'hektar') atau chip hektare", lambda s: "hektar" in _props(s) or "hektare" in _teks_kartu(s)),
    (r"\bmenunjuk|\bmenunjukkan\b", "aktor menunjuk", lambda s: "tunjuk" in _aksi(s)),
]
# kebalikan: benda yang tampil harus disebut narasi (agar tidak ada visual "nyasar")
TAMPIL_HARUS_DISEBUT = [
    ("hantu", r"burung hantu|\bhantu\b|sayap|terbang|sarang|rumah|malam|pintu"),
    ("tikus", r"tikus|padi|batang|rebah|gerogot|sawah|panen|racun|malam"),
]


def cek(sb):
    err, warn = [], []
    for i, s in enumerate(sb.get("scenes", []), 1):
        n = s.get("narasi", "").lower(); p = f"scene {i}"
        for pola, desk, bukti in ATURAN:
            if re.search(pola, n) and not bukti(s):
                err.append(f"{p}: narasi menyebut «{re.search(pola, n).group(0)}» tetapi visual tidak menampilkan: {desk}")
        for jenis, boleh in TAMPIL_HARUS_DISEBUT:
            if jenis in _props(s) and not re.search(boleh, n):
                warn.append(f"{p}: prop '{jenis}' tampil tetapi narasi tidak menyinggungnya")
        for a in s.get("aktor", []):
            if a.get("aksi") in ("perut", "tertawa") and not re.search(r"tertawa|terbahak|perut|ejek|lebih keras|geli", n) and not s.get("bubble"):
                err.append(f"{p}: aktor {a['id']} tertawa padahal narasi tidak menyebut tawa/ejekan")
        for num in re.findall(r"\d+(?:[.,]\d+)?", s.get("narasi", "")):
            if re.search(r"(juta|ribu|ton|hektare|persen|%)", n) and num not in _teks_kartu(s).replace("’", ","):
                warn.append(f"{p}: angka {num} di narasi belum ada di kartu/teks layar scene ini")
    return err, warn


def main(argv=None):
    a = argv if argv is not None else sys.argv[1:]
    if not a: print("pakai: engine.cli sinkron stories/NNN-slug"); return 2
    sb = json.loads((Path(a[0]) / "storyboard.json").read_text(encoding="utf-8"))
    err, warn = cek(sb)
    print(f"{len(sb['scenes'])} scene diperiksa; {len(err)} error, {len(warn)} peringatan")
    for e in err: print("  ERROR :", e)
    for w in warn: print("  warn  :", w)
    return 1 if err else 0


if __name__ == "__main__":
    sys.exit(main())
