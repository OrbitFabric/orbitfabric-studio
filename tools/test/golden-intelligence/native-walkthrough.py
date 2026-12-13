"""Drive the compiled Studio WebKitGTK window over a localhost W3C WebDriver."""
import argparse
import json
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

parser = argparse.ArgumentParser()
parser.add_argument("binary", type=Path)
parser.add_argument("reference", type=Path)
parser.add_argument("output", type=Path)
args = parser.parse_args()
args.output.mkdir(parents=True, exist_ok=True)
endpoint = "http://127.0.0.1:4448"
metadata = {"studioCommit": subprocess.check_output(["git", "rev-parse", "HEAD"]).decode().strip(),
            "studioTree": subprocess.check_output(["git", "rev-parse", "HEAD^{tree}"]).decode().strip(),
            "referenceCommit": subprocess.check_output(["git", "-C", str(args.reference), "rev-parse", "HEAD"]).decode().strip(),
            "binarySha256": hashlib.sha256(args.binary.read_bytes()).hexdigest(),
            "transport": "compiled Tauri, production IPC, local Core, WebKitGTK"}
(args.output / "provenance.json").write_text(json.dumps(metadata, indent=2)+"\n")


def command(method, route, payload=None):
    raw = None if payload is None else json.dumps(payload).encode()
    request = Request(endpoint + route, raw, method=method, headers={"Content-Type": "application/json"})
    try:
        with urlopen(request, timeout=60) as response:
            return json.load(response)["value"]
    except HTTPError as exc:
        raise RuntimeError(exc.read().decode()) from exc


def wait(check, description):
    until = time.monotonic() + 40
    while time.monotonic() < until:
        if check():
            return
        time.sleep(0.15)
    raise RuntimeError("Timed out waiting for " + description)


env = {**os.environ, "TAURI_WEBVIEW_AUTOMATION": "true", "LIBGL_ALWAYS_SOFTWARE": "1", "WEBKIT_DISABLE_DMABUF_RENDERER": "1"}
driver = subprocess.Popen(["WebKitWebDriver", "--host=127.0.0.1", "--port=4448"], env=env)
session = None
try:
    def ready():
        try:
            return command("GET", "/status")["ready"]
        except URLError:
            return False
    wait(ready, "WebKitGTK driver")
    cap = {"webkitgtk:browserOptions": {"binary": str(args.binary.resolve()), "args": []}}
    session = command("POST", "/session", {"capabilities": {"alwaysMatch": cap}})["sessionId"]
    route = "/session/" + session

    def js(script, *values):
        return command("POST", route + "/execute/sync", {"script": script, "args": list(values)})

    def exists(selector):
        wait(lambda: js("return !!document.querySelector(arguments[0])", selector), selector)

    def click_button(label):
        wait(lambda: js("""const button=[...document.querySelectorAll('button')].find(
          b=>b.offsetWidth && (b.textContent.trim()===arguments[0] || b.getAttribute("aria-label")===arguments[0]) && !b.disabled);
          if(button)button.click(); return !!button;""", label), label)

    def screenshot(name):
        # Read the mapped Xvfb window. WebKit's snapshot endpoint can stall
        # on an idle frame while the WebDriver session remains responsive.
        x, y, width, height = js("return [screenX,screenY,innerWidth,innerHeight]")
        subprocess.run(["import", "-window", "root", "-crop",
                        f"{width}x{height}+{x}+{y}", "+repage",
                        str(args.output / (name + ".png"))], check=True, timeout=15)

    exists(".launcher-panel")
    # Seed only ordinary launcher preferences. All engineering reads use the production IPC.
    js("localStorage.setItem('orbitfabric-studio.recent-missions',JSON.stringify([arguments[0]]));",
       str(args.reference.resolve()))
    command("POST", route + "/refresh", {})
    exists(".recent-mission")
    js("document.querySelector('.recent-mission').click()")
    exists(".participant-card")
    click_button("Scenarios")
    exists(".scenario-sources > summary")
    js("document.querySelector('.scenario-sources > summary').click()")
    wait(lambda: js("""const button=[...document.querySelectorAll('.source-candidate')].find(
      b=>b.textContent.includes('payload_stop_acquisition_verification.yaml'));
      if(button)button.click(); return !!button;"""), "exact Scenario in native source inventory")
    exists(".scenario-hero")
    def select(label, value):
        js("""const el=document.querySelector('select[aria-label="'+arguments[0]+'"]');
            el.value=arguments[1];el.dispatchEvent(new Event('change',{bubbles:true}));""", label, value)

    def choose_source(filename):
        js("const d=document.querySelector('.scenario-sources');if(!d.open)d.querySelector('summary').click();")
        wait(lambda: js("""const b=[...document.querySelectorAll('.source-candidate')].find(b=>b.textContent.includes(arguments[0]));
            if(b)b.click();return !!b;""", filename), filename)
        wait(lambda: js("return document.querySelector('.scenario-source-identity')?.textContent.includes(arguments[0])",filename), "loaded "+filename)
        js("const d=document.querySelector('.scenario-sources');if(d.open)d.querySelector('summary').click();")

    select("Inspect atom", "atom-0004")
    assert js("return document.querySelectorAll('.engineering-node').length===8")
    screenshot("native-g01")
    js("document.querySelector('.intelligence-toggle input').click()")
    js("""[...document.querySelectorAll('.experience-inspector button')].find(b=>b.textContent.includes('commands:payload.stop_acquisition')).click()""")
    exists(".intelligent-context")
    screenshot("native-g02")
    click_button("Investigate inspected subject")
    select("Question", "participation")
    click_button("Include loaded declaration")
    exists(".participation-result")
    assert js("return document.querySelector('.participation-result').textContent.includes('atom-0004')")
    click_button("Close investigation")
    camera=js("return document.querySelector('.react-flow__viewport').getAttribute('style')")
    click_button("Inspect atom")
    exists('.engineering-node[data-attention="inspection"]')
    frames=[]
    for i,delay in enumerate([0,.45,.45,1.1,.45,.45,2.1]):
        time.sleep(delay)
        frames.append(js("""return [...document.querySelectorAll('[data-attention]')].map(e=>({surface:e.getAttribute('data-attention-surface'),moving:e.getAttribute('data-attention-moving'),animation:getComputedStyle(e).animationName,delay:getComputedStyle(e).animationDelay}));"""))
        screenshot("native-g03-frame-"+str(i))
    (args.output/'native-animation.json').write_text(json.dumps(frames,indent=2))
    assert js("return document.querySelectorAll('[data-attention-moving]').length===0")
    assert js("return document.querySelectorAll('.engineering-node').length===8")
    assert js("return document.querySelector('.react-flow__viewport').getAttribute('style')")==camera
    click_button("Return to previous subject")
    assert js("return document.querySelector('.experience-inspector').textContent.includes('payload.stop_acquisition')")
    # Pan with native pointer actions and inspect again from the persistent dock.
    coords = js("""const c=document.querySelector('.scenario-engineering-canvas .react-flow');
        c.scrollIntoView({block:'center'});const r=c.getBoundingClientRect();
        return [Math.round(r.left+8),Math.round(r.top+35),Math.round(r.right-24)];""")
    x, y, end_x = coords
    command("POST", route+"/actions", {"actions":[{"type":"pointer","id":"mouse",
        "parameters":{"pointerType":"mouse"},"actions":[
        {"type":"pointerMove","x":x,"y":y,"duration":0},
        {"type":"pointerDown","button":0},
        {"type":"pointerMove","x":end_x,"y":y,"duration":450},
        {"type":"pointerUp","button":0}]}]})
    panned = js("return document.querySelector('.react-flow__viewport').getAttribute('style')")
    assert panned != camera
    click_button("Inspect atom")
    exists(".viewport-cue button")
    assert js("return document.querySelector('.react-flow__viewport').getAttribute('style')")==panned
    screenshot("native-outside-camera")
    click_button("Show atom-0004 in graph")
    exists('.engineering-node[data-reveal-wave="true"]')
    screenshot("native-reveal")
    click_button("Return to previous subject")
    choose_source("delayed_sband_downlink_backlog_pending.yaml")
    click_button("Engineering questions")
    click_button("Include loaded declaration")
    click_button("Close investigation")
    choose_source("payload_stop_acquisition_verification.yaml")
    click_button("Engineering questions")
    select("Question", "participation")
    wait(lambda: js("return document.querySelectorAll('.scope-recommendation').length>0"), "current proposals")
    def review_r1():
        js("""[...document.querySelectorAll('.scope-recommendation')].find(b=>
          b.textContent.includes('Payload stop acquisition verification')&&!b.textContent.includes(' + ')).click();""")
        exists(".scope-review-dialog[open]")
    js("document.querySelector('.scope-recommendation').scrollIntoView({block:'center'})")
    screenshot("native-recommendations")
    review_r1()
    assert js("return document.querySelector('.scope-review-summary').textContent.includes('2 currently selected')")
    assert js("return document.querySelector('.scope-review-summary').textContent.includes('1 proposed')")
    assert js("return document.querySelector('.scope-rationale').textContent.includes('atom-0004')")
    screenshot("native-g04")
    click_button("Cancel")
    assert js("return document.querySelector('.investigation-bar').textContent.includes('2 selected declarations')")
    review_r1()
    click_button("Apply reviewed Scope")
    assert js("return document.querySelector('.investigation-result-dock').textContent.includes('1 selected / 2 admitted')")
    exists('.investigation-result-dock[data-attention="confirmation"]')
    for i,delay in enumerate([0,.45,.45,1.1,.45,.45,2.1]):
        time.sleep(delay)
        screenshot("native-apply-frame-"+str(i))
    assert js("return document.querySelectorAll('[data-attention-moving]').length===0")
    select("Question", "execution")
    assert js("return document.querySelector('.answer-boundary').textContent.includes('UNSUPPORTED')")
    select("Question","participation")
    js("document.querySelector('.intelligence-toggle input').click()")
    click_button("Close investigation")
    choose_source("delayed_sband_downlink_backlog_pending.yaml")
    click_button("Engineering questions")
    click_button("Include loaded declaration")
    js("""const a=document.querySelector('select[aria-label="Anchor"]');
        a.value=[...a.options].find(o=>o.textContent==='data_products:radiation_histogram').value;
        a.dispatchEvent(new Event('change',{bubbles:true}));""")
    select("Representation","all")
    click_button("Close investigation")
    click_button("Inspect atom")
    exists(".engineering-node.is-selected .native-selection-marker")
    assert js("return JSON.parse(document.querySelector('.engineering-node.is-selected').dataset.inspectionIdentity).at(-1)==='atom-0030'")
    assert js("return document.querySelectorAll('.engineering-node').length===34")
    assert js("return document.querySelectorAll('[data-attention]').length===0")
    js("document.querySelector('.scenario-engineering-canvas').scrollIntoView({block:'center'})")
    screenshot("native-backlog-overview")
    click_button("Show inspected atom")
    screenshot("native-backlog-detail")
    print("PASS off-camera inspect/reveal, two waves, Scope recommendations, reviewed Apply feedback, dense backlog ordinary selection")
    print("PASS compiled Golden Tauri: real Core 1.4 and Reference Mission, G01/G02, exact participation, coordinated bounded animation, unchanged camera/eight atoms, Return, G04 two-to-one, Cancel/Apply, unchanged population, unsupported execution")
    print("Viewport:",js("return {width:innerWidth,height:innerHeight}"))
    print("Core:", shutil.which("orbitfabric"))
    print("WebView:", js("return navigator.userAgent"))
except Exception:
    if session:
        try:
            print("Visible Studio text:", js("return document.body.innerText.slice(-6000)"), flush=True)
            screenshot("native-failure")
        except Exception as diagnostic:
            print("WebDriver diagnostic:", diagnostic, flush=True)
    raise
finally:
    if session:
        command("DELETE", "/session/" + session)
    driver.terminate()
    driver.wait(timeout=10)
