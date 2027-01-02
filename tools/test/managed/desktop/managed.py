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
                "http://127.0.0.1:" + os.environ.get("IRE_MANAGED_PORT","4461") + path,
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
    req = WebView(binary, out.parent.parent).request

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
        if w==640: export(name+'-compact')
        time.sleep(.3)
        info=js('''const root=document.querySelector(arguments[0]);
          return {width:innerWidth,height:innerHeight,text:root.innerText,
          overflow:[document.documentElement,document.querySelector('.workspace-primary'),root,...root.querySelectorAll('*')].filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+2 && !['auto','scroll'].includes(getComputedStyle(e).overflowX) && e.tagName!=='INPUT').map(e=>[e.className,e.tagName,e.scrollWidth,e.clientWidth]),
          inaccessible:[...root.querySelectorAll('button:enabled,summary,select:enabled')].filter(e=>e.getClientRects().length && (e.tabIndex<0 && e.tagName!=='SUMMARY' || e.getBoundingClientRect().right>innerWidth+1)).map(e=>e.innerText)}''',selector)
        if name=='preparation':
            info['readinessHeight']=js("return document.querySelector('.run-readiness').getBoundingClientRect().height")
            assert 0<info['readinessHeight']<100
        assert not info['overflow'] and not info['inaccessible'],info
        save(name+'-surface-'+str(w),info)
        if w==640:
            for i,control in enumerate(['.execution-trust button','.integration-run-row > button'] if name=='preparation' else ['#open-exact-result','.eng-result .eng-inspector']):
                capture(name+'-compact-control-'+str(i),control)
            js("document.querySelector(arguments[0]).scrollIntoView({block:'start'})",selector)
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

def exact_walk(case, dest, record, a, result):
    file=dest/'integration_result.json'
    data=file.read_bytes()
    expected=sha(file)
    def settled():
        wait(lambda:js("return !!document.querySelector('.replay-controls button:enabled') && !document.querySelector('.evidence-actions button:disabled')"))
    def inspect():
        settled()
        wait(lambda:js("return document.querySelector('.exact-result')?.innerText.includes(arguments[0])",expected))
        details=js("return document.querySelector('.exact-result').textContent")
        assert expected in js("return document.querySelector('.replay-controls').textContent")
        assert record['instance_id'] in details and a['preparation']['attempt'] in details
        assert 'Accepted managed Run' in details and 'Integrity checked' in details
        assert '2 explicit mappings' in details
        assert 'Explicit Result subjects · 0' in details and 'Mapping or artifact subjects · 0' in details
        if case=='fprime':
            assert 'INFO' in details.upper() and 'Scenario accounting · unavailable' in details
        else: assert 'Scenario accounting · available' in details
        return details
    def keyboard_or_click(label):
        if windows:
            textclick(label)
            return
        assert js("""let b=[...document.querySelectorAll('button:enabled')].find(e=>e.textContent.includes(arguments[0]));
            b.focus();return document.activeElement===b""",label)
        subprocess.run(['xdotool','search','--onlyvisible','--name','^OrbitFabric Studio$','windowfocus','key','Return'],check=True)
    def back():
        keyboard_or_click('Return to Integration Result')
        wait(lambda:js("return !document.querySelector('.evidence-workspace')"))
        assert js("return document.querySelector(arguments[0]).value",selector)==record['instance_id']
        assert disabled(run)
        wait(lambda:js("return document.activeElement.id==='open-exact-result'"))
        assert json.loads(js("return document.querySelector('.projection-attempt details pre').textContent"))==a
    keyboard_or_click('Open in Evidence')
    details=inspect()
    capture(case+'-fresh','.eng-evidence')
    if case=='cosmos':
        export('handoff')
        if out.name in ('managed','windows'):
            req("POST",p+"/window/rect",dict(x=0,y=0,width=1664,height=992))
            export("handoff-large")
            req("POST",p+"/window/rect",dict(x=0,y=0,width=1280,height=820))
    js("document.querySelectorAll('.exact-result details').forEach(d=>d.open=true)")
    proof=dict(expected=expected,observed=js("return document.querySelector('.exact-result>code').textContent").split()[-1],details=details,layout=[])
    assert expected==proof['observed']
    for w,h in [(1280,820),(640,560),(1280,820)]:
        req('POST',p+'/window/rect',{'x':0,'y':0,'width':w,'height':h})
        time.sleep(.45)
        sizes=js("""return {w:innerWidth,h:innerHeight,overflow:[...document.querySelectorAll('.workspace-primary,.replay-controls,.evidence-workspace,.exact-result,.exact-result *, .result-choice')].filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+2 && getComputedStyle(e).overflowX!=='auto').map(e=>[e.className,e.tagName,e.scrollWidth,e.clientWidth])}""")
        print(case,sizes)
        proof['layout'].append(sizes)
        capture(case+'-'+str(w),'.exact-result>code')
    back()
    if case=='fprime':
        artifact=dest/result['artifacts'][0]['path']
        original=artifact.read_bytes()
        try:
            artifact.write_bytes(original+b' ')
            textclick('Open in Evidence')
            settled()
            wait(lambda:js("return !!document.querySelector('.replay-controls [role=alert]')"))
            notice=js("return document.querySelector('.replay-controls').innerText")
            assert 'does not match its declared SHA-256' in notice and 'Historical' in js("return document.querySelector('.exact-result').innerText"),notice
            proof['artifactMutation']=dict(path=str(artifact),changed=sha(artifact),notice=notice)
            capture('changed-artifact','.replay-controls')
        finally: artifact.write_bytes(original)
        assert sha(artifact)==result['artifacts'][0]['sha256']
        textclick('Retry exact Result')
        inspect()
        back()
    if case=='cosmos':
        for name,bytes_ in [('substitute',data+b' '),('missing',None),('malformed',b'{')]:
            try:
                if bytes_ is None: file.unlink()
                else: file.write_bytes(bytes_)
                textclick('Open in Evidence')
                settled()
                wait(lambda:js("return !!document.querySelector('.replay-controls [role=alert]')"))
                notice=js("return document.querySelector('.replay-controls').innerText")
                assert expected in notice and 'Historical' in js("return document.querySelector('.exact-result').innerText")
                if name=='substitute': assert sha(file) in notice
                proof[name]=notice
                capture(name,'.replay-controls')
            finally: file.write_bytes(data)
            textclick('Retry exact Result')
            inspect()
            back()
    proof['returned']=True
    save(case+'-continuity',proof)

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
    # Observe the real hydration before opening the Mission. Never subtract
    # a pending-to-ready difference from a capture state comparison.
    js("""
      window.hydration=[];
      window.monitor=new MutationObserver(()=>{
        const strip=document.querySelector('.studio-main-surface .hydration-strip');
        if(!strip)return;
        const state=[...strip.querySelectorAll('.hydration-status')].map(e=>[e.querySelector('strong').innerText,e.className,e.innerText]);
        if(JSON.stringify(state)!==JSON.stringify(hydration.at(-1)))hydration.push(state);
      });
      monitor.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});
    """)
    click('.recent-mission')
    wait(lambda:js("""const s=document.querySelector('.studio-main-surface .hydration-strip');
      return s?.innerText.includes('Core snapshot loaded') && s.querySelectorAll('.hydration-ready').length===4"""))
    trace=js("monitor.disconnect();return hydration")
    save('hydration',trace)
    phases=[row[1].split()[-1] for state in trace for row in state if row[0]=='Relations']
    assert phases[-1]=='hydration-ready' and set(phases)<={'hydration-pending','hydration-ready'}
    assert phases==sorted(phases),phases
    print('Relations before Capture',phases)
    export('mission')
    textclick('Integrations')
    wait(lambda:js("return document.querySelectorAll(arguments[0]+' option').length===arguments[1]",selector,len(inventory)+1))
    info=js('return {origin:location.href,identity:document.documentElement.dataset.studioVisualIdentity,ua:navigator.userAgent}')
    assert (info.get('identity') or 'default')==('default' if out.name=='ordinary-managed' else 'dark-dimmed') and info['origin'].rstrip('/')==('http://tauri.localhost' if windows else 'tauri://localhost')
    info.update(core=shutil.which('orbitfabric'),binary=sha(binary),inventory=inventory)
    save('environment',info)
    export('empty-integration')
    for lane,case,expected in [
        ('cosmos','cosmos','Accepted Result'),('fprime','fprime','Accepted Result'),
        ('fprime','collision','Preparation rejected'),('fprime','producer','Producer failed'),
        ('cosmos','scenario','Preparation rejected'),('fprime','input','Preparation rejected')]:
        if out.name=='ordinary-managed' and case!='cosmos': continue
        print('BEGIN',case,flush=True)
        record=lanes[lane]
        manifest=Path(record['manifest_path'])
        identity=json.loads(manifest.read_text())['integration']['id']
        profile=profiles/(lane+'.yaml')
        if case=='producer':
            bad=out/'bad-profile.yaml'
            bad.write_text(profile.read_text().replace('id: payload.stop_acquisition','id: payload.unknown_command'))
            profile=bad
        choose('')
        wait(lambda: js("return !document.querySelector('.integration-run-row')"))
        js("""for (let [key,value] of [['profiles',arguments[1]],['output-dirs',arguments[2]]])
            localStorage.setItem('orbitfabric-studio.integration-'+key, JSON.stringify({[arguments[0]]:value}))""",identity,str(profile),str(root))
        choose(record['instance_id'])
        wait(lambda:js("return [...document.querySelectorAll('.integration-path')].some(x=>arguments[0].includes(x.title))",[str(profile), "\\\\?\\"+str(profile)] if windows else [str(profile)]))
        if case=='cosmos':
            js("document.querySelector(arguments[0]).closest('details').open=true",selector)
            capture('instance','.eng-grid')
            js("document.querySelector(arguments[0]).closest('details').open=false",selector)
            assert js("return document.querySelectorAll('.eng-grid aside .eng-choice').length")==3
        if case=='cosmos':
            capture('unbound','.projection-binding')
            textclick('Review lifecycle')
            capture('lifecycle','#lifecycle')
            js("document.querySelector('#lifecycle').closest('details').open=false")
        textclick('Prepare Core Input Set')
        wait(lambda:js("return [...document.querySelectorAll('button')].some(b=>b.textContent.includes('Regenerate Core Input Set'))"))
        if lane=='cosmos':
            assert disabled(button) and disabled(run)
            textclick(scenario)
            wait(lambda:js("return [...document.querySelectorAll('button')].some(b=>b.textContent==='Bind Scenario')"))
            assert disabled(button)
            textclick('Bind Scenario')
            if case=='cosmos':
                click(button)
                textclick('Unbind Scenario')
                assert disabled(button) and disabled(run)
                textclick('Bind Scenario')
                assert disabled(run)
                capture('binding','.projection-binding')
                screen('preparation','.eng-grid')
                assert disabled(run) and not disabled(button)
                click(button)
                assert not disabled(run)
                textclick('Revoke authorization')
                assert disabled(run) and not disabled(button)
                print('PASS explicit consent revoked')
        else:
            assert not js("return !!document.querySelector('.projection-binding')")
        prep=preparation()
        assert prep['installed']['instanceId']==record['instance_id'] and os.path.samefile(prep['core'],shutil.which('orbitfabric'))
        assert prep['context']['stateOverride']==os.environ['ORBITFABRIC_STATE_DIR']
        dest=Path(prep['outputDir'])
        assert not dest.exists()
        click(button)
        wait(lambda:not disabled(run))
        if case in lanes:
            capture(case+'-authorized','.eng-consent')
            if case=='cosmos': export('prepared',run)
            shutil.copytree(Path(prep['inputManifest']).parent,out/(case+'-input'),dirs_exist_ok=True)
        if case=='collision':
            dest.mkdir()
            (dest/'integration_result.json').write_text('stale')
        if case=='scenario':
            path=Path(prep['sources'][0]['path'])
            assert os.environ.get('RF_DISPOSABLE_REFERENCE')==str(ref)
            original=path.read_bytes()
            path.write_bytes(original+b'\n')
        if case=='input':
            path=Path(prep['inputManifest']).parent/'entity_index.json'
            path.write_bytes(path.read_bytes()+b' ')
        try:
            click(run)
            wait(lambda:js("return !!document.querySelector('.projection-attempt')?.innerText.includes(arguments[0])",prep['attempt']))
        finally:
            if case=='scenario': path.write_bytes(original)
        a=json.loads(js("return document.querySelector('.projection-attempt details pre').textContent"))
        save(case,a)
        capture(case,'.projection-attempt')
        print(case,a['outcome'],a['detail'][:300],flush=True)
        assert a['preparation']==prep and a['outcome']==expected and disabled(run),a['detail']
        if expected=='Preparation rejected':
            assert not a['invocation']
            if case=='collision': assert (dest/'integration_result.json').read_text()=='stale'
            else: assert not dest.exists()
        elif case in lanes:
            capture(case+'-artifacts','.result-summary')
            wait(lambda:js("return !document.querySelector('.eng-band').innerText.includes('Pending')"))
            screen(case+'-result','.eng-result')
            export(case+'-result','.eng-mapping')
            assert js("return document.querySelectorAll('.eng-mapping').length") == 2
            click('#artifact-list + .eng-cards button')
            capture(case+'-inspector','.eng-result .eng-inspector')
            assert 'Read SHA-256' in js("return document.querySelector('.eng-result .eng-inspector').innerText")
            click('.eng-result .eng-inspector .eng-follow')
            wait(lambda:js("return !!document.querySelector('.eng-mapping[aria-pressed=true]')"))
            click('.eng-result .eng-inspector .eng-follow')
            wait(lambda:js("return !!document.querySelector('.eng-document[aria-pressed=true]')"))
            if case=='fprime':
                for i,n in [(0,13),(1,12)]:
                    click('.eng-result .eng-facet:nth-of-type('+str(i+3)+')')
                    sel='#result-diagnostics details:nth-of-type('+str(i+1)+')'
                    wait(lambda:js("return document.querySelector(arguments[0]).open",sel))
                    click(sel+' button')
                    assert js("return document.querySelectorAll(arguments[0]+' .replay-stage').length",sel)==n
                    capture('producer-details-'+str(n),sel+' summary')
                    if n==12: export('expanded',sel+' summary')
                if out.name in ('managed','windows'):
                    js("document.querySelector('.projection-attempt details').open=true")
                    export('full-attempt','.projection-attempt details summary')
                    js("document.querySelector('.projection-attempt details').open=false")
            print('PASS derivation navigation and producer details',case)
            r=json.loads(a['invocation']['stdout'])
            assert r['instance_id']==record['instance_id'] and r['argv'][0]==record['execution_argv_prefix'][0]
            assert a['resultSha256']==sha(dest/'integration_result.json')
            result=json.loads((dest/'integration_result.json').read_text())
            assert result==r['result'] and result['result']=='succeeded' and len(result['mappings'])==2
            assert len(result['artifacts'])==(4 if lane=='cosmos' else 2)
            for artifact in result['artifacts']:
                assert sha(dest/artifact['path'])==artifact['sha256']
            if lane=='cosmos':
                rows=json.loads((dest/next(x['path'] for x in result['artifacts'] if x['id']=='scenario.accounting')).read_text())['records']
                assert len(rows)==8 and {r['atom_id']:r['disposition'] for r in rows}=={
                    f'atom-{n:04d}':('projected' if n in (1,4,6) else 'not_projected') for n in range(1,9)}
            else:
                assert not prep['sources'] and '--operation-input' not in r['argv']
                observed = {}
                for artifact in result['artifacts']:
                    file = dest/artifact['path']
                    observed[file.name] = (file.stat().st_size, sha(file))
                save('fprime-persisted', observed)
                assert observed == {
                    'OF_Commands.fppi': (164, '78a915fc66976f089233b3429c92988fbba5e32c3087657ed459a89b4dc9365b'),
                    'OF_Telemetry.fppi': (187, 'a28c417487f71532d71f0b2aef6d6a76e172e97cb39dfceb1fc539e8e8ca22f4'),
                }, observed
            print('RECEIPT', case, record['instance_id'], prep['operation'], r['argv'], r['result_path'],
                  a['resultSha256'], len(result['mappings']), len(result['artifacts']), flush=True)
            exact_walk(case,dest,record,a,result)
        if expected!='Accepted Result':
            assert not js("return !!document.querySelector('.result-summary')")
        if case=='producer':
            prior=json.loads((out/'fprime.json').read_text())
            textclick('Inspect previous accepted Result')
            wait(lambda:js("return document.querySelector('.eng-result')?.textContent.includes('Retained replay')"))
            history=js("return document.querySelector('.eng-result').textContent")
            assert prior['resultSha256'] in history and disabled(run)
            assert json.loads(js("return document.querySelector('.projection-attempt details pre').textContent"))==a
            save('previous',dict(previous=prior['resultSha256'],failure=a['preparation']['attempt'],observed=history))
            capture('previous','.projection-attempt')
        print('PASS',case,flush=True)
except Exception:
    print(js("return document.body.innerText")[:5500])
    raise
finally:
    req('DELETE',p)
