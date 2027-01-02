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
                "http://127.0.0.1:4462" + path,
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
    rec,=[i for i in inventory if i['manifest_path']==str(fp)]
    other,=[i for i in inventory if i['manifest_path']==str(cosmos)]
    base=json.loads(fp.read_bytes())
    spec=base['profile_schemas'][0]
    # Two local fault fixtures. No installed package or adapter source is edited.
    packages=[]
    for case,cmd in [('process','import sys;sys.exit(9)'),
      ('malformed','import sys,pathlib;pathlib.Path(sys.argv[-1],"integration_result.json").write_text("{bad")')]:
        package=out/case/'package.json'
        schema=package.parent/spec['path']
        schema.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(fp.parent/spec['path'],schema)
        base['execution']['argv_prefix']=[sys.executable,'-c',cmd]
        package.write_text(json.dumps(base))
        packages.append(str(package))
    profilemap={json.loads(m.read_text())['integration']['id']:str(profiles/(lane+'.yaml')) for lane,m in [('fprime',fp),('cosmos',cosmos)]}
    wait(lambda: js("return !!document.querySelector('.launcher-panel')"))
    js("""localStorage.clear();
    for(let [key,value] of Object.entries(arguments[0]))localStorage.setItem('orbitfabric-studio.'+key,JSON.stringify(value))""",
    {'recent-missions':[str(ref)],'integration-packages':packages,'integration-profiles':profilemap,
     'integration-output-dirs':{k:str(root) for k in profilemap}})
    req("POST",p+"/refresh",{})
    click('.recent-mission')
    textclick('Integrations')
    wait(lambda:js("return document.querySelectorAll(arguments[0]+' option').length===arguments[1]",selector,len(inventory)+1))
    choose(rec['instance_id'])
    textclick('Prepare Core Input Set')
    choose(other['instance_id'])
    wait(lambda:js("return !!document.querySelector('.projection-binding')"))
    time.sleep(2)
    assert disabled(run) and not js("return !!document.querySelector('.projection-review')")
    assert not js("return document.body.innerText.includes('Regenerate Core Input Set')")
    capture('replacement',selector)
    print("PASS A to B while preparing")
    choose(rec['instance_id'])
    textclick('Prepare Core Input Set')
    prep=preparation()
    click(button)
    wait(lambda:not disabled(run))
    # Only the disposable copy of inventory is hidden from the normal Core.
    inventory_file=Path(os.environ['ORBITFABRIC_STATE_DIR'])/'inventory.json'
    assert inventory_file.parent.name=='missing-simulation'
    backup=inventory_file.with_suffix('.bak')
    inventory_file.rename(backup)
    try:
        click(run)
        wait(lambda:js("return !!document.querySelector('.projection-attempt')"))
    finally: backup.replace(inventory_file)
    a=json.loads(js("return document.querySelector('.projection-attempt details pre').textContent"))
    assert a['outcome']=='Preparation rejected' and not a['invocation'] and 'missing' in a['detail']
    assert not Path(prep['outputDir']).exists()
    save('missing',a)
    capture('missing','.projection-attempt')
    print('PASS missing instance',a['detail'])
    for package,case,expected in zip(packages,['process','malformed'],['Process failure','Invalid Result']):
        js("let s=[...document.querySelectorAll('select')].find(x=>[...x.options].some(o=>o.value===arguments[0]));s.value=arguments[0];s.dispatchEvent(new Event('change',{bubbles:true}))",package)
        textclick('Prepare Core Input Set')
        prep=preparation()
        click(button)
        click(run)
        wait(lambda:js("return !!document.querySelector('.projection-attempt')?.innerText.includes(arguments[0])",prep['attempt']))
        a=json.loads(js("return document.querySelector('.projection-attempt details pre').textContent"))
        save(case,a)
        capture(case,'.projection-attempt')
        assert a['outcome']==expected and not a['preparation']['installed']
        assert not js("return !!document.querySelector('.result-summary')")
        print("PASS legacy fault fixture",case,a['outcome'])
    choose(rec['instance_id'])
    wait(lambda:js("return !!document.querySelector('.projection-attempt')?.innerText.includes('Preparation rejected')"))
    assert not js("return !!document.querySelector('.result-summary')")
    print("PASS failed attempt restored without success")
    js("""const buttons=[...document.querySelectorAll('button')];
      buttons.find(x=>x.textContent.includes('Prepare Core Input Set')).click();
      buttons.find(x=>x.textContent.trim()==='Refresh').click()""")
    wait(lambda:js("return !document.querySelector('.integration-run-row')"))
    wait(lambda:js("return [...document.querySelectorAll('button:enabled')].some(b=>b.textContent.trim()==='Refresh')"))
    textclick("Integrations")
    wait(lambda:js("return document.querySelectorAll(arguments[0]+' option').length===arguments[1]",selector,len(inventory)+1))
    choose(rec['instance_id'])
    wait(lambda:js("return !!document.querySelector('.integration-run-row')"))
    assert disabled(button) and disabled(run)
    assert not js("return !!document.querySelector('.projection-attempt') || document.body.innerText.includes('Regenerate Core Input Set')")
    capture("generation",selector)
    print('PASS generation replacement, consent, late input and attempted Result cleared')
except Exception:
    print(js("return document.body.innerText")[-3500:])
    raise
finally:
    req('DELETE',p)
