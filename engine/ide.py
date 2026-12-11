"""Langkah 1: generator kartu ide lewat Claude API (tanpa dependensi, urllib saja).

Butuh env ANTHROPIC_API_KEY. Tanpa itu, isi stories/<id>/ide.md secara manual
dengan template di prompts/ide.md.
"""
import json
import os
import sys
import urllib.request
from pathlib import Path

API = "https://api.anthropic.com/v1/messages"
MODEL = os.environ.get("CERITA_MODEL", "claude-sonnet-5-5")


def claude(prompt, max_tokens=2000):
    key = os.environ.get("ANTHROPIC_API_KEY")
    if not key:
        raise SystemExit("ANTHROPIC_API_KEY belum diset. Isi ide.md manual (lihat prompts/ide.md).")
    body = json.dumps({"model": MODEL, "max_tokens": max_tokens,
                       "messages": [{"role": "user", "content": prompt}]}).encode()
    req = urllib.request.Request(API, body, {"x-api-key": key, "anthropic-version": "2023-06-01",
                                             "content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.load(r)["content"][0]["text"]


def main(argv=None):
    argv = argv or sys.argv[1:]
    tema = " ".join(argv) or "pertanian dan kearifan lokal Nusantara"
    prompt = Path(__file__).parent.parent.joinpath("prompts/ide.md").read_text(encoding="utf-8")
    print(claude(prompt.replace("{{TEMA}}", tema)))


if __name__ == "__main__":
    main()
