"""Langkah 2: parser + validator naskah 7 beat.

Format file naskah.md:

    # Judul cerita
    ## 1. Hook
    teks...
    ## 2. Setup
    ...
"""
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path

BEATS = ["hook", "setup", "pengejek", "tenang", "eskalasi", "kamu-tahu", "payoff"]
MIN_WORDS, MAX_WORDS = 130, 240
HOOK_MIN, HOOK_MAX = 8, 15
MORAL_WORDS = ("moral", "pelajaran", "intinya", "jadi,", "ingatlah", "semoga")


@dataclass
class Naskah:
    judul: str = ""
    beats: dict = field(default_factory=dict)

    @property
    def teks(self):
        return " ".join(self.beats[b] for b in BEATS if b in self.beats)

    @property
    def jumlah_kata(self):
        return len(self.teks.split())

    @property
    def estimasi_detik(self):
        return round(self.jumlah_kata / 2.7)


def parse(path):
    n, cur = Naskah(), None
    for line in Path(path).read_text(encoding="utf-8").splitlines():
        if line.startswith("# "):
            n.judul = line[2:].strip()
        elif m := re.match(r"##\s*\d+\.\s*(.+)", line):
            cur = m.group(1).strip().lower().replace(" ", "-").replace(",", "")
            n.beats[cur] = ""
        elif cur and line.strip() and not line.startswith(">"):
            n.beats[cur] = (n.beats[cur] + " " + line.strip()).strip()
    return n


def validate(n):
    """Kembalikan (errors, warnings)."""
    err, warn = [], []
    for b in BEATS:
        if not n.beats.get(b):
            err.append(f"beat '{b}' kosong / tidak ada")
    if err:
        return err, warn
    hk = len(n.beats["hook"].split())
    if not HOOK_MIN <= hk <= HOOK_MAX:
        err.append(f"hook {hk} kata (target {HOOK_MIN}-{HOOK_MAX})")
    if not MIN_WORDS <= n.jumlah_kata <= MAX_WORDS:
        err.append(f"naskah {n.jumlah_kata} kata (target {MIN_WORDS}-{MAX_WORDS})")
    if not re.search(r"\d", n.beats["setup"] + n.beats["payoff"]):
        err.append("tidak ada angka di setup/payoff (wajib satu angka tepat)")
    if '"' not in n.beats["pengejek"] and "“" not in n.beats["pengejek"]:
        err.append("beat pengejek harus berisi kutipan langsung dalam tanda kutip")
    if not n.beats["kamu-tahu"].lower().startswith("kamu tahu"):
        warn.append("beat 'kamu-tahu' sebaiknya diawali 'Kamu tahu,'")
    last = n.beats["payoff"].lower()
    if any(w in last for w in MORAL_WORDS):
        warn.append("payoff terdengar seperti moral cerita; hapus agar video bisa loop")
    if not 45 <= n.estimasi_detik <= 100:
        warn.append(f"estimasi durasi {n.estimasi_detik} dtk (ideal 60-95)")
    return err, warn


def main(argv=None):
    argv = argv or sys.argv[1:]
    if not argv:
        print("pakai: python -m engine.naskah stories/xxx/naskah.md ...")
        return 2
    bad = 0
    for p in argv:
        n = parse(p)
        err, warn = validate(n)
        print(f"{p}: {n.jumlah_kata} kata, ~{n.estimasi_detik} dtk")
        for e in err: print("  ERROR :", e)
        for w in warn: print("  warn  :", w)
        bad += bool(err)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
