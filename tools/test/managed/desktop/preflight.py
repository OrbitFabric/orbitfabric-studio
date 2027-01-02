import os, json, time, subprocess
from urllib.request import urlopen, Request
from urllib.error import HTTPError
from pathlib import Path
import sys

binary, ref, fp, cosmos, out = map(lambda arg: Path(arg).resolve(), sys.argv[1:])
out.mkdir(parents=True, exist_ok=True)


def req(method, path, body=None):
    try:
        with urlopen(
            Request(
                "http://127.0.0.1:4463" + path,
                None if body is None else json.dumps(body).encode(),
                headers={"Content-Type": "application/json"},
                method=method,
            ),
            timeout=140,
        ) as f:
            return json.load(f)["value"]
    except HTTPError as e:
        raise RuntimeError(e.read().decode()) from e


s = req(
    "POST",
    "/session",
    {
        "capabilities": {
            "alwaysMatch": {
                "webkitgtk:browserOptions": {"binary": str(binary), "args": []}
            }
        }
    },
)["sessionId"]
p = "/session/" + s


def js(script, *args):
    return req("POST", p + "/execute/sync", {"script": script, "args": list(args)})


def wait(fn):
    for i in range(320):
        if fn():
            return
        time.sleep(0.25)
    raise RuntimeError(js("return document.body.innerText")[-4000:])


import base64, hashlib, shutil
sha = lambda file: hashlib.sha256(Path(file).read_bytes()).hexdigest()
selector = 'select[aria-label="Installed instance"]'
button = '.execution-trust button'
run = '.integration-run-row > button'
scenario = 'payload_stop_acquisition_verification.yaml'
def choose(i):
    js("let s=document.querySelector(arguments[0]);s.value=arguments[1];s.dispatchEvent(new Event('change',{bubbles:true}))",selector,i)
def click(sel):
    wait(lambda: js("return !!document.querySelector(arguments[0]+':enabled')",sel))
    js("document.querySelector(arguments[0]).click()",sel)
def textclick(t):
    wait(lambda: js("return [...document.querySelectorAll('button:enabled')].some(b=>b.textContent.includes(arguments[0]))",t))
    js("[...document.querySelectorAll('button:enabled')].find(b=>b.textContent.includes(arguments[0])).click()",t)
def capture(name,sel):
    js("document.querySelector(arguments[0]).scrollIntoView({block:'center'})",sel)
    time.sleep(.45)
    (out/(name+'.png')).write_bytes(base64.b64decode(req('GET',p+'/screenshot')))
def save(name, value):
    (out/(name+'.json')).write_text(json.dumps(value,indent=2))
def disabled(sel):
    return js("return document.querySelector(arguments[0]).disabled",sel)
def preparation():
    wait(lambda:js("return !!document.querySelector('.projection-review pre')"))
    return json.loads(js("return document.querySelector('.projection-review pre').textContent"))
try:
    assert __debug__
    inventory=json.loads(subprocess.check_output(['orbitfabric','adapter','list','--json']))
    root=out/'outputs'
    root.mkdir(exist_ok=True)
    profiles=ref/'engineering-stories/01-one-contract-flight-ground/reference-project/profiles'
    lanes={}
    for lane,manifest in [('fprime',fp),('cosmos',cosmos)]:
        record,=[i for i in inventory if i['manifest_path']==str(manifest)]
        assert not shutil.which(Path(record['execution_argv_prefix'][0]).name)
        lanes[lane]=record
    wait(lambda: js("return !!document.querySelector('.launcher-panel')"))
    js("localStorage.clear();localStorage.setItem('orbitfabric-studio.recent-missions',JSON.stringify([arguments[0]]))",str(ref))
    req("POST",p+"/refresh",{})
    click('.recent-mission')
    textclick('Integrations')
    wait(lambda:js("return document.querySelectorAll(arguments[0]+' option').length===arguments[1]",selector,len(inventory)+1))
    info=js('return {origin:location.href,identity:document.documentElement.dataset.studioVisualIdentity,ua:navigator.userAgent}')
    assert info['identity']=='dark-dimmed' and info['origin'].rstrip('/')=='tauri://localhost'
    info.update(core=shutil.which('orbitfabric'),binary=sha(binary),inventory=inventory)
    save('environment',info)
    original=Path(os.environ['ORBITFABRIC_STATE_DIR'])/'inventory.json'
    exe=Path(info['core'])
    assert original.parent.name=='drift-simulation' and exe.parent.name=='launcher-simulation'
    record=lanes['fprime']
    profile=profiles/'fprime.yaml'
    identity=json.loads(fp.read_bytes())['integration']['id']
    js("""for (let [key,value] of [['profiles',arguments[1]],['output-dirs',arguments[2]]])
            localStorage.setItem('orbitfabric-studio.integration-'+key, JSON.stringify({[arguments[0]]:value}))""",identity,str(profile),str(root))
    choose(record['instance_id'])
    for case in ('manifest-mismatch','core-unavailable'):
        textclick('Prepare Core Input Set' if case=='manifest-mismatch' else 'Regenerate Core Input Set')
        prep=preparation()
        assert prep['core']==str(exe)
        click(button)
        wait(lambda:not disabled(run))
        path=original if case=='manifest-mismatch' else exe
        backup=path.with_suffix('.reserved')
        path.rename(backup)
        try:
            if case=='manifest-mismatch':
                inventory_copy=json.loads(backup.read_bytes())
                for item in inventory_copy['instances']:
                    if item['instance_id']==record['instance_id']: item['manifest_sha256']='0'*64
                path.write_text(json.dumps(inventory_copy))
            else:
                alternate=shutil.which('orbitfabric')
                assert alternate and alternate!=str(exe)
                print('PATH fallback available',alternate)
            click(run)
            wait(lambda:js("return !!document.querySelector('.projection-attempt')?.innerText.includes(arguments[0])",prep['attempt']))
            a=json.loads(js("return document.querySelector('.projection-attempt details pre').textContent"))
            save(case,a)
            capture(case,'.projection-attempt')
            assert a['outcome']=='Preparation rejected' and not a['invocation'] and not Path(prep['outputDir']).exists()
            print('PASS',case,a['detail'])
        finally:
            backup.replace(path)
finally:
    req('DELETE',p)
