"""Private qualification only. Use a fresh short root and Python 3.11."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import urllib.request

assert __debug__
root = Path(sys.argv[1]).absolute()
root.mkdir()
os.chdir(root)
ev = root / 'ev'
ev.mkdir()
os.environ['ORBITFABRIC_STATE_DIR'] = str(root / 'state')


def run(*args):
    return subprocess.check_output(args, text=True).strip()


def pin(repo, folder, commit):
    run('git', 'init', '-q', folder)
    run('git', '-C', folder, 'config', 'core.autocrlf', 'false')
    run('git', '-C', folder, 'fetch', '-q', '--depth=1', f'https://github.com/OrbitFabric/{repo}.git', commit)
    run('git', '-C', folder, 'checkout', '-q', '--detach', 'FETCH_HEAD')
    assert run('git', '-C', folder, 'rev-parse', 'HEAD') == commit
    print(repo, commit)


def check(path, expected):
    digest = hashlib.sha256(Path(path).read_bytes()).hexdigest()
    print(path, digest)
    assert digest == expected


pin('orbitfabric-reference-mission', 'reference', 'e8f4a392e0bc3075df1ea3b00b842ba6b9e6e5ca')
pin('orbitfabric-adapter-catalog', 'catalog', '8225039db3d32a2e81ac1e17c24a10c81bc0e0ab')
tag = run('git', 'ls-remote', 'https://github.com/OrbitFabric/orbitfabric-openc3-cosmos-adapter.git', 'refs/tags/v0.2.2')
print(tag)
assert tag.split()[0] == 'c1c0db38ced29a544a5d3164a61b609a8466079c'
catalog = root / 'catalog/catalog.json'
check(catalog, '55c9e79e6ad20f2e8b0f1fdc779a4cd540e5a68a64dc37ab31e0c714d46be519')
req = ev / 'orbitfabric-install.txt'
urllib.request.urlretrieve('https://github.com/OrbitFabric/orbitfabric/releases/download/v1.4.0/orbitfabric-install.txt', req)
check(req, '69a22b70be1ea9cc40e1f392de96eb12ea149f2ac422358823fa7fe2a2a3a591')
run(sys.executable, '-m', 'venv', 'core')
bin_dir = root / ('core/Scripts' if os.name == 'nt' else 'core/bin')
python = bin_dir / ('python.exe' if os.name == 'nt' else 'python')
core = bin_dir / ('orbitfabric.exe' if os.name == 'nt' else 'orbitfabric')
subprocess.run([python, '-m', 'pip', 'install', '-r', req], check=True)
assert run(core, '--version') == 'orbitfabric 1.4.0'
for name, version in [('fprime', '0.1.3'), ('openc3-cosmos', '0.2.2'), ('openc3-cosmos', '0.2.2')]:
    raw = run(core, 'adapter', 'install', name, '--version', version, '--catalog', catalog, '--json')
    instance = json.loads(raw)['installed']['instance_id']
    (ev / f'{instance}-install.json').write_text(raw)
    report = run(core, 'adapter', 'verify', instance, '--json')
    (ev / f'{instance}-verify.json').write_text(report)
    print(name, version, instance, report)
inventory = run(core, 'adapter', 'list', '--json')
(ev / 'inventory.json').write_text(inventory)
rows = json.loads(inventory)
assert len(rows) == len({r['instance_id'] for r in rows}) == 3
for row in rows:
    check(row['manifest_path'], row['manifest_sha256'])
