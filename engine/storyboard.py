"""Langkah 3: naskah.md -> storyboard.json (7-14 scene) + validator skema.

Deterministik (tanpa API): kalimat dipecah jadi scene, lalu tiap beat memakai
template aktor/kamera/efek. Hasilnya sengaja mudah disunting manual.
Penanda **kata** di naskah menjadi HURUF KAPITAL (caption berwarna kuning).
"""
import json
import re
import sys
from pathlib import Path

from . import naskah as N

SETS = {"kota", "desa", "sawah", "istana", "laut", "gurun", "ruangan", "malam"}
KAMERA = {"geser-kanan", "geser-kiri", "zoom-in", "zoom-out", "dekat", "diam"}
AKSI = {"diam", "bicara", "jalan", "tertawa", "tunjuk", "kaget", "pikir", "sombong", "senang", "sedih"}
TOPI = {"none", "rambut", "topi", "peci", "kerudung", "caping", "mahkota", "helm", "topi-pelaut"}
EFEK = {"guncang", "puing", "kilat", ""}
CAHAYA = {"senja", "pagi", "siang", "malam"}
TRANSISI = {"hitam", "putih", "sapu", "iris", "zoom", "lebur"}
MODE_HANTU = {"terbang", "meluncur", "sambar", "mendarat", "hinggap", "diam"}
MODE_TIKUS = {"lari", "makan", "diam", "kaget"}
AKSI |= {"tarik", "periksa", "menanti", "bahu_papan", "ukur", "gali", "semprot", "tuang", "angkat", "pikul", "keranjang", "bahu", "perut", "melongok", "geleng", "tolak", "salam", "duduk", "jongkok", "jongkok_diam"}
PROPS = {"hantu", "tikus", "rubuha", "hektar","kios", "parit", "tanah", "kabut", "hujan-ikan", "karung", "guci", "peti", "papan", "bola", "lonceng", "meja", "pohon", "batu", "koin", "kapal", "teks", "ikan", "padi", "guci", "papan"}
MAX_SCENE_WORDS = 20

DEFAULT = {
    "set": "desa",
    "suara": "id-ID-ArdiNeural",
    "tokoh": {
        "hero": {"warna": "#3d5a98", "kulit": "#ffd6a5", "topi": "caping", "warna_topi": "#e1b96e"},
        "pengejek": {"warna": "#c44536", "kulit": "#f6c99a", "topi": "peci", "jenggot": True},
    },
}
QUOTE = re.compile(r'["“][^"”]+["”]')
NUMTXT = re.compile(r"(\d[\d.,]*)\s*(juta|ribu|miliar|persen|%|ton|kg|hektare|ha)?", re.I)


def emphasize(t):
    return re.sub(r"\*\*(.+?)\*\*", lambda m: m.group(1).upper(), t)


def sentences(text):
    """Pecah kalimat tanpa memotong isi tanda kutip."""
    quotes = QUOTE.findall(text)
    for i, q in enumerate(quotes):
        text = text.replace(q, f"\x00{i}\x00", 1)
    parts = [p.strip() for p in re.split(r"(?<=[.!?])\s+", text) if p.strip()]
    out = []
    for p in parts:
        out.append(re.sub(r"\x00(\d+)\x00", lambda m: quotes[int(m.group(1))], p))
    return out


def chunk(sents, cap=MAX_SCENE_WORDS):
    """Gabungkan kalimat pendek (<6 kata) dengan tetangganya, batasi panjang scene."""
    out, cur = [], ""
    for s in sents:
        if cur and (len(cur.split()) >= 6 or len((cur + " " + s).split()) > cap):
            out.append(cur); cur = s
        else:
            cur = (cur + " " + s).strip()
    if cur: out.append(cur)
    return out


def big_number(text):
    for m in NUMTXT.finditer(text):
        if m.group(2):
            return f"{m.group(1)} {m.group(2)}".upper()
    return None


def actor(i, x, aksi, **kw):
    return {"id": i, "x": x, "aksi": aksi, **kw}


def build(n, cfg=None):
    cfg = {**DEFAULT, **(cfg or {})}
    st, scenes = cfg["set"], []
    cams = ["geser-kanan", "geser-kiri", "zoom-in", "zoom-out"]
    ci = 0

    def cam():
        nonlocal ci
        c = cams[ci % len(cams)]; ci += 1
        return c

    for beat in N.BEATS:
        first = len(scenes)
        pieces = chunk(sentences(n.beats[beat])) if beat != "pengejek" else [n.beats[beat]]
        for k, raw in enumerate(pieces):
            last = k == len(pieces) - 1
            s = {"narasi": emphasize(re.sub(r"\s+", " ", raw)), "set": st, "kamera": cam()}
            if beat == "hook":
                s["kamera"] = "zoom-in"
                s["aktor"] = [actor("hero", 0.4, "bicara")]
            elif beat == "setup":
                s["aktor"] = [actor("hero", 0.3, "bicara" if k == 0 else "diam"),
                              actor("pengejek", 0.75, "diam", hadap=-1)]
            elif beat == "pengejek":
                q = QUOTE.search(raw)
                s["kamera"] = "dekat"; s["fokus"] = "pengejek"
                s["aktor"] = [actor("pengejek", 0.55, "tertawa", hadap=-1)]
                if q:
                    s["bubble"] = {"oleh": "pengejek", "teks": q.group(0), "mulai": 0.45}
            elif beat == "tenang":
                s["aktor"] = [actor("hero", 0.3, "jalan", jalan_ke=0.55),
                              actor("pengejek", 0.82, "sombong", hadap=-1)]
            elif beat == "eskalasi":
                s["aktor"] = [actor("hero", 0.3, "jalan" if k % 2 == 0 else "diam", **({"jalan_ke": 0.4} if k % 2 == 0 else {})),
                              actor("pengejek", 0.75, "tertawa" if k < 2 else "sombong", hadap=-1)]
            elif beat == "kamu-tahu":
                s["aktor"] = [actor("hero", 0.5, "pikir" if k == 0 else "bicara")]
            elif beat == "payoff":
                s["aktor"] = [actor("hero", 0.3, "senang"),
                              actor("pengejek", 0.72, "sombong", aksi_akhir="kaget", ganti=0.4, hadap=-1)]
                num = big_number(raw)
                if num:
                    s["props"] = [{"jenis": "teks", "x": 0.5, "teks": num, "anim": "muncul", "dy": -600}]
                if last:
                    s["efek"] = "kilat"; s["kamera"] = "zoom-out"
            for dk in cfg.get("dekor", {}).get(beat, []):   # props dekor per beat (dari tokoh.json)
                s.setdefault("props", []).insert(0, dict(dk))
            if len(s["narasi"].split()) > MAX_SCENE_WORDS + 4:
                s["_warn"] = "narasi panjang"
            scenes.append(s)
        for kt in cfg.get("kartu", {}).get(beat, []):   # kartu infografik per beat (dari tokoh.json)
            k = dict(kt); idx = min(first + k.pop("scene", 0), len(scenes) - 1); scenes[idx].setdefault("kartu", []).append(k)
    for ent in sorted(cfg.get("pisah") or [], key=lambda e: e if isinstance(e, int) else e[0], reverse=True):   # pisah scene k (1-based): di kalimat terakhir, atau sebelum kata tertentu
        k, kata = (ent, None) if isinstance(ent, int) else (ent[0], ent[1])
        s0 = scenes[k - 1]
        if kata:
            m = re.search(r"\s+(?=" + re.escape(kata) + r"\b)", s0["narasi"]); ss = [s0["narasi"][:m.start()], s0["narasi"][m.end():]] if m else [s0["narasi"]]
        else:
            ss = re.split(r"(?<=[.!?])\s+", s0["narasi"].strip())
        if len(ss) > 1:
            b = json.loads(json.dumps(s0)); s0["narasi"] = " ".join(ss[:-1]); b["narasi"] = ss[-1]
            for x in ("kartu", "efek", "bubble"): b.pop(x, None)
            scenes.insert(k, b)
    for k, v in (cfg.get("adegan") or {}).items():   # koreografi tulisan tangan: timpa kunci scene ke-k (1-based)
        scenes[int(k) - 1].update(json.loads(json.dumps(v)))
    for a, b in zip(scenes, scenes[1:]):  # jangan ada dua kamera sama berturut-turut
        if isinstance(a["kamera"], str) and a["kamera"] == b["kamera"] and b["kamera"] not in ("dekat", "diam"):
            b["kamera"] = next(c for c in cams if c != a["kamera"] and c != b["kamera"])
    return {"tts": "auto", "suara": cfg["suara"], "bahasa": "id", "musik": True,
            "tokoh": cfg["tokoh"], "scenes": scenes}


def teks_naskah(n):
    """Seluruh teks naskah (7 beat) dalam bentuk normal: huruf kecil, tanpa **, tanda baca dirapikan."""
    return norm(" ".join(n.beats[b] for b in N.BEATS))


def norm(t):
    return re.sub(r"\s+", " ", re.sub(r"[\"“”*]", "", t)).strip().lower()


def dari_adegan(n, ad, cfg):
    """Mode adegan eksplisit (stories/NNN/adegan.json): tiap scene = satu potong narasi + koreografi lengkapnya.
    PENJAGA: gabungan narasi semua scene HARUS sama dengan naskah.md, jadi visual tidak bisa menyimpang dari cerita."""
    scenes = []
    for k, sc in enumerate(ad["scenes"], 1):
        s = json.loads(json.dumps(sc)); s.setdefault("set", cfg.get("set", "sawah")); s.setdefault("kamera", "diam")
        s["narasi"] = emphasize(re.sub(r"\s+", " ", s["narasi"]))
        scenes.append(s)
    gab, asli = norm(" ".join(s["narasi"] for s in scenes)), teks_naskah(n)
    if gab != asli:
        import difflib
        d = [x for x in difflib.ndiff(asli.split(), gab.split()) if x[0] in "+-"][:12]
        raise ValueError("narasi adegan.json tidak sama dengan naskah.md: " + " ".join(d))
    sb = {"tts": "auto", "suara": cfg["suara"], "bahasa": "id", "musik": ad.get("musik", True), "sfx": ad.get("sfx", False), "tokoh": cfg["tokoh"], "scenes": scenes}
    if ad.get("ambien"): sb["ambien"] = ad["ambien"]
    if ad.get("voice"): sb["voice"] = ad["voice"]; sb["tts"] = "none"
    return sb


def validate(sb):
    err, warn = [], []
    sc = sb.get("scenes", [])
    if not 7 <= len(sc) <= 30:
        err.append(f"{len(sc)} scene (target 7-30)")
    ids = set(sb.get("tokoh", {}))
    for t, c in sb.get("tokoh", {}).items():
        if c.get("topi", "none") not in TOPI: err.append(f"tokoh {t}: topi tidak dikenal")
    prev = None
    for i, s in enumerate(sc, 1):
        p = f"scene {i}"
        if not s.get("narasi"): err.append(f"{p}: narasi kosong")
        if s.get("set", "kota") not in SETS: err.append(f"{p}: set tidak dikenal")
        if not isinstance(s.get("kamera"), dict) and s.get("kamera", "diam") not in KAMERA: err.append(f"{p}: kamera tidak dikenal")
        if s.get("efek", "") not in EFEK: err.append(f"{p}: efek tidak dikenal")
        c = s.get("cahaya")
        if c is not None:
            nm = [c] if isinstance(c, str) else [c.get("dari"), c.get("ke")]
            if any(x not in CAHAYA for x in nm): err.append(f"{p}: cahaya tidak dikenal {nm}")
        tr = s.get("transisi") or {}
        for kk in ("masuk", "keluar"):
            if tr.get(kk) and tr[kk] not in TRANSISI: err.append(f"{p}: transisi {kk} '{tr[kk]}' tidak dikenal")
        for pr in s.get("props", []):
            for kf in pr.get("kunci", []) or []:
                md = kf.get("mode")
                if pr.get("jenis") == "hantu" and md and md not in MODE_HANTU: err.append(f"{p}: mode hantu '{md}' tidak dikenal")
                if pr.get("jenis") == "tikus" and md and md not in MODE_TIKUS: err.append(f"{p}: mode tikus '{md}' tidak dikenal")
        ac = s.get("aktor", [])
        if len(ac) > 6: err.append(f"{p}: >6 aktor")
        for a in ac:
            if a["id"] not in ids: err.append(f"{p}: aktor '{a['id']}' tidak ada di tokoh")
            if a.get("aksi", "diam") not in AKSI: err.append(f"{p}: aksi '{a.get('aksi')}' tidak dikenal")
            for key in ("x", "jalan_ke"):
                if key in a and not 0.1 <= a[key] <= 0.9: warn.append(f"{p}: {key} di luar 0.2-0.8 mendekati tepi")
        b = s.get("bubble")
        if b:
            if len(b["teks"].split()) > 8: err.append(f"{p}: bubble >8 kata")
            if b["oleh"] not in {a['id'] for a in ac}: err.append(f"{p}: bubble oleh aktor yang tidak ada di scene")
        for pr in s.get("props", []):
            if pr.get("jenis") not in PROPS: err.append(f"{p}: prop '{pr.get('jenis')}' tidak dikenal")
        if isinstance(prev, str) and s.get("kamera") == prev and prev not in (None, "diam"):
            warn.append(f"{p}: kamera sama dengan scene sebelumnya")
        prev = s.get("kamera")
        if len(s.get("narasi", "").split()) > MAX_SCENE_WORDS + 4: warn.append(f"{p}: narasi panjang")
    return err, warn


def durasi(sb):
    return round(sum(len(s["narasi"].split()) / 2.7 + 0.4 for s in sb["scenes"]))


def main(argv=None):
    a = argv if argv is not None else sys.argv[1:]
    if not a:
        print("pakai: engine.cli storyboard stories/NNN-slug   |   engine.cli cek-storyboard file.json"); return 2
    cmd, target = (a[0], a[1]) if a[0] in ("buat", "cek") and len(a) > 1 else ("buat", a[0])
    if cmd == "cek":
        sb = json.loads(Path(target).read_text(encoding="utf-8"))
    else:
        d = Path(target)
        cfg = json.loads((d / "tokoh.json").read_text(encoding="utf-8")) if (d / "tokoh.json").exists() else None
        n = N.parse(d / "naskah.md")
        e0, _ = N.validate(n)
        if e0:
            print("naskah belum valid:", *e0, sep="\n  "); return 1
        ad = d / "adegan.json"
        try:
            sb = dari_adegan(n, json.loads(ad.read_text(encoding="utf-8")), {**DEFAULT, **(cfg or {})}) if ad.exists() else build(n, cfg)
        except ValueError as ex:
            print("GAGAL:", ex); return 1
        (d / "storyboard.json").write_text(json.dumps(sb, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"tulis {d / 'storyboard.json'}")
    err, warn = validate(sb)
    print(f"{len(sb['scenes'])} scene, estimasi ~{durasi(sb)} dtk")
    from . import sinkron
    e2, w2 = sinkron.cek(sb)
    err += e2; warn += w2
    for e in err: print("  ERROR :", e)
    for w in warn: print("  warn  :", w)
    return 1 if err else 0


if __name__ == "__main__":
    sys.exit(main())
