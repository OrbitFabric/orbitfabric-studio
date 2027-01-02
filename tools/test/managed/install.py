"""Private qualification only. Use a fresh short root and Python 3.11."""
import hashlib
import json
import os
import shutil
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
pin('orbitfabric-adapter-catalog', 'catalog', 'afee3a4014f186155a093b0cc57cea933a1e8015')
assert run('git', '-C', 'catalog', 'rev-parse', 'HEAD^{tree}') == '7d3b774c8c933b3942fbdc0b98d028e985fceb7a'
producer = 'f2071232925332eda666ed5fc219f5a0b1f65385'
assert run('git', 'ls-remote', 'https://github.com/OrbitFabric/orbitfabric-fprime-adapter.git',
           'refs/tags/v0.1.4').split()[0] == producer
pin('orbitfabric-fprime-adapter', 'producer-source', producer)
assert run('git', '-C', 'producer-source', 'rev-parse', 'HEAD^{tree}') == '4344e29a19538cafadf7c883276d542b1b6da34c'
tag = run('git', 'ls-remote', 'https://github.com/OrbitFabric/orbitfabric-openc3-cosmos-adapter.git', 'refs/tags/v0.2.2')
print(tag)
assert tag.split()[0] == 'c1c0db38ced29a544a5d3164a61b609a8466079c'
catalog = root / 'catalog/catalog.json'
check(catalog, 'f20261b03c804a51629a84fb381a371f3e55d3ae32f6217e2d53046cd5c35b5c')
shutil.copyfile(catalog, ev / 'catalog.json')
req = ev / 'orbitfabric-install.txt'
urllib.request.urlretrieve('https://github.com/OrbitFabric/orbitfabric/releases/download/v1.4.0/orbitfabric-install.txt', req)
check(req, '69a22b70be1ea9cc40e1f392de96eb12ea149f2ac422358823fa7fe2a2a3a591')
run(sys.executable, '-m', 'venv', 'core')
bin_dir = root / ('core/Scripts' if os.name == 'nt' else 'core/bin')
python = bin_dir / ('python.exe' if os.name == 'nt' else 'python')
core = bin_dir / ('orbitfabric.exe' if os.name == 'nt' else 'orbitfabric')
subprocess.run([python, '-m', 'pip', 'install', '-r', req], check=True)
assert '#sha256=e7876e8e582431f38cac0a5ef9f0b8f48a8e5a378c8b6d35dead9d6381268670' in req.read_text()
pins = {
    '0.1.4': ('855bb0ac82494aecd172004db0eac902edaf809816c75aa32cdc74f4376331ea',
              'f9ed8fad3287c89c11d06fdf6cfcd0b3159f94c25a2c9885000d4bdebd321d96',
              'd9749ea105a5b0464dcf58bfaa69536bd2a16eddaeda8e6b39daee9efbc9bfd6'),
    '0.2.2': ('405b1d034c6026ade7d1a023c0aa58f5d6cfba3118714c703f1e4bcc98d447ca',
              '1b34c1fb1d168c28f82990a16048b121abe77f37e4003df2025ea8f1c4c8e107',
              '62570e5312868867c2272d0b34a9dae46028331bc916bdb8a00e7602ed4cc4b1'),
}
assert run(core, '--version') == 'orbitfabric 1.4.0'
for name, version in [('fprime', '0.1.4'), ('openc3-cosmos', '0.2.2'), ('openc3-cosmos', '0.2.2')]:
    raw = run(core, 'adapter', 'install', name, '--version', version, '--catalog', catalog, '--json')
    record = json.loads(raw)['installed']
    instance = record['instance_id']
    assert record['release_version'] == version
    assert (record['release_descriptor_sha256'], record['artifact_sha256'], record['manifest_sha256']) == pins[version]
    for key in ('manifest', 'release_descriptor'):
        file = Path(record[key + '_path'])
        check(file, record[key + '_sha256'])
        shutil.copyfile(file, ev / f'{instance}-{key}.json')
    (ev / f'{instance}-install.json').write_text(raw)
    report = run(core, 'adapter', 'verify', instance, '--json')
    (ev / f'{instance}-verify.json').write_text(report)
    verified = json.loads(report)
    assert verified['instance_id'] == instance
    for field in ('backend_materialization', 'execution_binding', 'manifest_conformance',
                  'manifest_integrity', 'release_descriptor_integrity'):
        assert verified[field]['status'] == 'PASS'
    print(name, version, instance, report)
inventory = run(core, 'adapter', 'list', '--json')
(ev / 'inventory.json').write_text(inventory)
rows = json.loads(inventory)
assert len(rows) == len({r['instance_id'] for r in rows}) == 3
for row in rows:
    check(row['manifest_path'], row['manifest_sha256'])
