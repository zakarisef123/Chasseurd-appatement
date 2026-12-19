#!/usr/bin/env python3
"""
Fabrique wordpress/cotentin-immo.zip : l'extension WordPress (code PHP de wordpress/cotentin-immo/)
avec une copie du site public (pages FR et EN, assets, CRM).

    python3 -B site-src/build.py      # régénère d'abord les pages
    python3 -B wordpress/build.py     # puis le zip à téléverser dans WordPress
"""
import hashlib
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'wordpress' / 'cotentin-immo'
OUT = ROOT / 'wordpress' / 'cotentin-immo.zip'
# tout le dépôt est copié dans site/ sauf ce qui n'est pas le site public
EXCLUDE = {'docs', 'propositions', 'netlify', 'netlify.toml', 'site-src', 'node_modules', 'data', 'server.js',
           'package.json', 'package-lock.json', 'README.md', 'wordpress'}


def site_files():
    for top in sorted(ROOT.iterdir()):
        if top.name in EXCLUDE or top.name.startswith('.'):
            continue
        items = [top] if top.is_file() else sorted(p for p in top.rglob('*') if p.is_file())
        for p in items:
            rel = p.relative_to(ROOT)
            if any(part.startswith('.') or part == '__pycache__' for part in rel.parts) or p.suffix == '.pyc':
                continue
            yield p, rel.as_posix()


def main():
    files = list(site_files())
    if not (ROOT / 'index.html').exists() or not (ROOT / 'en' / 'index.html').exists():
        raise SystemExit('Pages absentes : lancez d\'abord python3 -B site-src/build.py')
    h = hashlib.sha1()
    for p, rel in files:
        h.update(rel.encode())
        h.update(p.read_bytes())
    plugin = sorted(p for p in SRC.rglob('*') if p.is_file() and '__pycache__' not in p.parts)
    for p in plugin:
        h.update(p.relative_to(SRC).as_posix().encode())
        h.update(p.read_bytes())
    build = h.hexdigest()[:10]
    stamp = (2026, 1, 1, 0, 0, 0)

    def add(z, arc, data):
        info = zipfile.ZipInfo(arc, stamp)
        info.compress_type = zipfile.ZIP_DEFLATED
        info.external_attr = 0o644 << 16
        z.writestr(info, data, compresslevel=9)

    tmp = OUT.with_suffix('.tmp')
    with zipfile.ZipFile(tmp, 'w') as z:
        for p in plugin:
            data = p.read_bytes()
            if p.name == 'cotentin-immo.php':
                assert b"'@BUILD@'" in data
                data = data.replace(b"'@BUILD@'", f"'{build}'".encode())
            add(z, 'cotentin-immo/' + p.relative_to(SRC).as_posix(), data)
        for p, rel in files:
            add(z, 'cotentin-immo/site/' + rel, p.read_bytes())
    tmp.replace(OUT)
    size = OUT.stat().st_size / 1e6
    print(f'✓ {OUT.relative_to(ROOT)} : {len(files)} fichiers du site, {len(plugin)} fichiers de l\'extension, {size:.1f} Mo (build {build})')


if __name__ == '__main__':
    main()
