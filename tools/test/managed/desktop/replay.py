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
                "http://127.0.0.1:" + os.environ.get("IRE_REPLAY_PORT","4464") + path,
                None if body is None else json.dumps(body).encode(),
                headers={"Content-Type": "application/json"},
                method=method,
            ),
            timeout=140,
        ) as f:
            return json.load(f)["value"]
    except HTTPError as e:
        raise RuntimeError(e.read().decode()) from e


windows = os.name == 'nt'
if windows:
    from webview import WebView
    driver = WebView(binary, out.parent.parent, 'replay')
    req = driver.request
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
    for i in range(180):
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

exec(Path(__file__).with_name('exports.py').read_text())
def screen(name,selector):
    if windows:
        for w,h in [(640,560),(1280,820)]:
            req('POST',p+'/window/rect',{'x':0,'y':0,'width':w,'height':h})
            wait(lambda:js("return innerWidth===arguments[0]",w))
            if w==640: export(name+'-compact')
        return
    for w,h in [(640,560),(1024,768),(1440,900),(1280,820)]:
        req('POST',p+'/window/rect',{'x':0,'y':0,'width':w,'height':h})
        time.sleep(.4)
        js("document.querySelector(arguments[0]).scrollIntoView({block:'start'})",selector)
        if w==640 and name in ('cosmos-result','investigation'): export(name+'-compact')
        time.sleep(.3)
        info=js('''const root=document.querySelector(arguments[0]);
          return {width:innerWidth,height:innerHeight,text:root.innerText,
          overflow:[document.documentElement,document.querySelector('.workspace-primary'),root,...root.querySelectorAll('*')].filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+2 && !['auto','scroll'].includes(getComputedStyle(e).overflowX) && e.tagName!=='INPUT').map(e=>[e.className,e.tagName,e.scrollWidth,e.clientWidth]),
          inaccessible:[...root.querySelectorAll('button:enabled,summary,select:enabled')].filter(e=>e.getClientRects().length && (e.tabIndex<0 && e.tagName!=='SUMMARY' || e.getBoundingClientRect().right>innerWidth+1)).map(e=>e.innerText)}''',selector)
        save(name+'-surface-'+str(w),info)
        (out/(name+'-surface-'+str(w)+'.png')).write_bytes(base64.b64decode(req('GET',p+'/screenshot')))
        assert not info['overflow'] and not info['inaccessible'],info
        def enter(css):
            assert js("""let b=document.querySelector(arguments[0]).querySelector(arguments[1]);b.focus();
                return b.getBoundingClientRect().width>0 && document.activeElement===b""",selector,css),css
            subprocess.run(['xdotool','search','--onlyvisible','--name','^OrbitFabric Studio$','windowfocus','key','Return'],check=True)
            time.sleep(.25)
        if w==640:
            assert js("return !document.querySelector(arguments[0]).querySelector('.eng-options').offsetWidth",selector)
            enter('.eng-rail button[aria-expanded]')
            assert js("return !!document.querySelector(arguments[0]).querySelector('.eng-options').offsetWidth",selector)
            capture(name+'-selector',selector+' .eng-options')
            enter('.eng-rail button[aria-expanded]')
            enter('.eng-rail .eng-compact button:last-child')
            assert js("return document.activeElement.matches('.eng-inspector')")
            enter('.eng-inspector button.eng-compact')
            assert js("return document.activeElement.tagName==='H1'")
        js("""let root=document.querySelector(arguments[0]), rail=root.querySelector('.eng-rail button[aria-expanded]');
            if(!root.querySelector('.eng-options').offsetWidth)rail.click();
            root.querySelectorAll('.eng-value summary').forEach(e=>e.click())""",selector)
        time.sleep(.2)
        info['expanded']=js("return document.querySelector(arguments[0]).innerText",selector)
        assert js("""return [...document.querySelector(arguments[0]).querySelectorAll('.eng-value[open] code')].some(e=>e.innerText.length===64 && e.offsetWidth>0)""",selector)
        if w==1280: capture(name+'-identity',selector+' .eng-inspector')
        js("""let root=document.querySelector(arguments[0]), rail=root.querySelector('.eng-rail button[aria-expanded]');
            root.querySelectorAll('.eng-value[open] summary').forEach(e=>e.click());
            if(rail.offsetWidth && rail.ariaExpanded==='true')rail.click()""",selector)
        time.sleep(.2)
        save(name+'-surface-'+str(w),info)
        print('Surface',name,w,info['overflow'],info['inaccessible'])

def picker(label,file):
    textclick(label)
    if windows:
        driver.select_file(file)
        return
    time.sleep(.8)
    def x(*a):
        return subprocess.check_output(['xdotool',*a],text=True).strip()
    print(x('search','--onlyvisible','--name','.+','getwindowname','%@'))
    dialog=x('search','--onlyvisible','--name','Load exact Integration Result|Locate identical Result|Locate identical manifest|Load retained Evidence Set').splitlines()[-1]
    for attempt in range(2):
        x('windowfocus',dialog)
        x('key','ctrl+l')
        time.sleep(.45)
        x('key','ctrl+a')
        x('type','--delay','6',str(file))
        time.sleep(.9)
        x('key','Return')
        for _ in range(12):
            time.sleep(.2)
            open_windows=x('search','--onlyvisible','--name','.+').splitlines()
            if dialog not in open_windows:
                print('Picker closed',label, file)
                time.sleep(.55)
                return
        print('GTK picker still open',dialog, x('getwindowfocus','getwindowname'))
        if x('getwindowfocus')!=dialog: break
    raise RuntimeError('GTK dialog did not close: '+str(file))

try:
    wait(lambda: js("return !!document.querySelector('.launcher-panel')"))
    js("localStorage.clear();localStorage.setItem('orbitfabric-studio.recent-missions',JSON.stringify([arguments[0]]))",str(ref))
    req("POST",p+"/refresh",{})
    click('.recent-mission')
    textclick('Evidence')
    wait(lambda:js("return !!document.querySelector('.evidence-workspace')"))
    export('empty-evidence')
    root=out/'sp3-r1'
    shutil.copytree(Path.cwd()/'tests/fixtures/sp3-r1',root,dirs_exist_ok=True)
    picker('Load Evidence Set',root/'evidence-set.json')
    wait(lambda:js("return !!document.querySelector('#record-browser')"))
    assert not js("return !!document.querySelector('.exact-result,.evidence-atoms')")
    textclick('Browse records (2)')
    textclick('Inspect cosmos-result-envelope')
    wait(lambda:js("return document.querySelector('.eng-inspector h2').innerText==='cosmos-result-envelope'"))
    capture('independent-record','.eng-inspector')
    print('PASS native independent browse without Result or Scenario')
    textclick('Scenarios')
    js("document.querySelector('.scenario-sources > summary').click()")
    textclick(scenario)
    wait(lambda:js("return !!document.querySelector('.scenario-hero')"))
    export('scenario')
    textclick('Evidence')
    root=out/'sp3-r1'
    shutil.copytree(Path.cwd()/'tests/fixtures/sp3-r1',root,dirs_exist_ok=True)
    file=root/'cosmos/integration_result.json'
    manifest=root/'evidence-set.json'
    digest=sha(file)
    assert digest=='21eafa806e7553eb9dccac89f9443c17079222731a2f36bc035aa1fc3db033ba'
    assert sha(manifest)=='75d08de8486b715d381f7d8d3a2a74d2a88ef25a0317a42ead4efd1dbd9f3252'
    picker('Load Integration Result',file)
    wait(lambda:js("return document.querySelector('.exact-result')?.textContent.includes(arguments[0])",digest))
    picker('Load Evidence Set',manifest)
    wait(lambda:js("return document.querySelector('.evidence-workspace')?.textContent.includes(arguments[0])",sha(manifest)))
    print('PASS frozen identities')
    click('.evidence-atoms li:nth-child(6) button')
    click('.evidence-atoms li:nth-child(2) button')
    assert 'not_projected' in js("return document.querySelector('.eng-projected').innerText")
    capture('not-projected','.eng-projected')
    click('.evidence-atoms li:nth-child(6) button')
    click('.eng-assertion')
    wait(lambda:js("return document.activeElement.matches('.eng-inspector')"))
    textclick('Return to selection')
    assert js("return document.activeElement.matches('.eng-assertion')")
    print('PASS not_projected, exact record and Return focus')
    capture('atom','.replay-lane')
    screen('investigation','.eng-evidence')
    export('retained','.eng-evidence button:enabled')
    facts=js("return document.querySelector('.eng-evidence').innerText")
    for x in ('expected · false','radiation_payload.acquisition_active','Direct atom · atom-0006','Scoped mapping · mapping.op-0002','Scoped artifact · scenario.accounting','13 authored subjects','Explicit Result subject'):
        assert x in facts,x
    assert js("return document.querySelector('.eng-evidence').innerText.includes('Mapping or artifact subjects · 3')")
    save('frozen',js("return document.querySelector('.evidence-workspace').textContent"))
    def body(sel):
        return js("return document.querySelector(arguments[0])?.innerText || ''",sel)
    def steady():
        wait(lambda:js("return !document.querySelector('.evidence-actions button:disabled')"))
    def refresh():
        js("document.querySelector('.result-choice').focus()")
        textclick('Refresh exact manifest')
        steady()
        assert js("return document.activeElement.matches('.result-choice')")
    def checked():
        return js("return [...document.querySelectorAll('.evidence-workspace > .direct-evidence:last-of-type .evidence-record>summary')].map(e=>e.textContent)")
    def records():
        return js("return [...document.querySelectorAll('.evidence-workspace > .direct-evidence .evidence-record>summary')].filter(e=>!e.closest('.exact-result')).map(e=>e.textContent)")
    proof=dict(identity=js("return document.documentElement.dataset.studioVisualIdentity||'default'"),binary=sha(binary),
        result=digest,manifest=sha(manifest),verified=records(),layout=[])
    assert len(proof['verified'])==2 and all('verified' in r for r in records())
    assert 'mapping.op-0002' in body('.eng-projected') and 'verified' in body('.eng-scoped')
    assert js("return document.querySelectorAll('.evidence-atoms button').length")==8
    for w,h in [(640,560),(1280,820)]:
        req('POST',p+'/window/rect',{'x':0,'y':0,'width':w,'height':h})
        time.sleep(.5)
        js("document.querySelectorAll('.evidence-workspace > .direct-evidence .evidence-record').forEach(e=>e.open=true)")
        layout=js("""return [innerWidth,innerHeight,[...document.querySelectorAll('.workspace-primary,.replay-controls,.evidence-workspace,.evidence-workspace *')].filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+2 && getComputedStyle(e).overflowX!=='auto').map(e=>[e.className,e.tagName,e.scrollWidth,e.clientWidth])]""")
        print('layout',layout)
        proof['layout'].append(layout)
        capture('subjects-'+str(w),'.exact-result .evidence-record')
    for item,label in [(manifest,'manifest'),(file,'reference')]:
        data=item.read_bytes()
        for state in ['missing','changed']:
            try:
                if state=='missing': item.unlink()
                else: item.write_bytes(data+b' ')
                refresh()
                info=body('.evidence-notice') if item==manifest else str(records())
                print(label,state,info)
                if item==manifest:
                    assert info and 'Historical' in body('.evidence-workspace')
                    if state=='changed': assert sha(item) in info and proof['manifest'] in info
                else: assert ('missing' if state=='missing' else 'digest_mismatch') in info
                proof[label+'-'+state]=info
                capture(label+'-'+state,'.evidence-notice' if item==manifest else '#record-browser')
            finally: item.write_bytes(data)
            refresh()
            assert records()==proof['verified'] and not body('.evidence-notice')
    print('PASS missing, changed, restored and focus retained')
    alternate=out/'relocated-set'
    shutil.copytree(root,alternate)
    candidate=alternate/'evidence-set.json'
    candidate.write_bytes(manifest.read_bytes()+b' ')
    picker('Locate identical manifest',candidate)
    steady()
    assert sha(candidate) in body('.evidence-notice') and 'Historical' in body('.evidence-workspace')
    candidate.write_bytes(manifest.read_bytes())
    picker('Locate identical manifest',candidate)
    steady()
    assert str(candidate) in body('.evidence-workspace') and records()==proof['verified']
    print('PASS identical manifest relocation and changed-byte refusal')
    alt=out/'moved/integration_result.json'
    shutil.copytree(file.parent,alt.parent,dirs_exist_ok=True)
    alt.write_bytes(file.read_bytes()+b' ')
    substitute=sha(alt)
    picker('Locate identical Result',alt)
    steady()
    assert substitute in body('.replay-controls') and digest in body('.replay-controls')
    assert 'Historical' in body('.exact-result')
    alt.write_bytes(file.read_bytes())
    picker('Locate identical Result',alt)
    steady()
    assert str(alt) in body('.exact-result') and digest in body('.exact-result')
    proof['moved']=body('.exact-result')
    capture('relocated','.exact-result>code')
    alt.write_bytes(file.read_bytes()+b' ')
    picker('Load Integration Result',alt)
    steady()
    assert substitute in body('.exact-result') and 'Explicit Result subjects · 0' in body('.exact-result')
    assert 'Mapping or artifact subjects · 0' in body('.exact-result') and not js("return !!document.querySelector('.eng-scoped')")
    assert 'verified' in body('.evidence-layout .direct-evidence')
    proof['different']=body('.exact-result')
    proof['atom']=body('.evidence-layout .direct-evidence')
    capture('different','.exact-result>code')
    print('PASS relocation, explicit replacement, exact correlation and direct atom continuity')
    for lane in ['cosmos','fprime','producer']:
        folder=out.parent/('windows' if windows else 'managed')
        receipt=json.loads((folder/(lane+'.json')).read_text())
        selected=folder/'outputs'/receipt['preparation']['attempt']/'integration_result.json'
        picker('Load Integration Result',selected)
        steady()
        assert sha(selected) in body('.exact-result')
        assert 'Explicit Result subjects · 0' in body('.exact-result') and 'Mapping or artifact subjects · 0' in body('.exact-result')
        assert 'Retained replay' in body('.exact-result')
        if lane=='producer':
            js("document.querySelector('.exact-result .producer-details details').open=true")
            assert 'Producer failed' in body('.exact-result') and 'OF_FPRIME_EXECUTION_FAILED' in body('.exact-result')
            capture('producer','.exact-result .producer-details')
        if lane=='cosmos':
            assert 'mapping.op-0002' in body('.eng-projected') and not js("return !!document.querySelector('.eng-scoped')")
        capture(lane+'-selected','.eng-evidence')
        if lane=='cosmos': export('paired')
        proof[lane]=body('.exact-result')
        print('PASS',lane,'no inherited Result association')
    save('proof',proof)
finally:
    print(js("return document.body.innerText")[-1300:])
    req('DELETE',p)
