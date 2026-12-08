"""Drive the compiled Studio WebKitGTK window over a localhost W3C WebDriver."""
import argparse
import base64
import json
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


env = {**os.environ, "TAURI_WEBVIEW_AUTOMATION": "true", "LIBGL_ALWAYS_SOFTWARE": "1"}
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
          b=>b.offsetWidth && b.textContent.trim()===arguments[0] && !b.disabled);
          if(button)button.click(); return !!button;""", label), label)

    def screenshot(name):
        (args.output / (name + ".png")).write_bytes(base64.b64decode(command("GET", route + "/screenshot")))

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
    click_button("Engineering questions")
    click_button("Include loaded declaration")
    js("""const a=document.querySelector('select[aria-label="Anchor"]');
          a.value=[...a.options].find(o=>o.textContent==='commands:payload.stop_acquisition').value;
          a.dispatchEvent(new Event('change',{bubbles:true}));""")
    wait(lambda: js("return document.querySelector('.investigation-table')?.textContent.includes('atom-0004')"), "native command participation")
    screenshot("native-disabled")
    js("""const label=[...document.querySelectorAll('label')].find(l=>l.textContent.trim()==='Investigation assistance');
          label.querySelector('input').click();""")
    exists(".advice-questions button")
    js("Array.from(document.querySelectorAll('.advice-questions button')).find(b => b.textContent.includes('Where does this subject participate?')).click()")
    wait(lambda: js("return !!document.querySelector('.question-advice select option:nth-child(2)')"), "worker Scope proposal")
    js("""const s=document.querySelector('.question-advice select'); s.selectedIndex=1;
          s.dispatchEvent(new Event('change',{bubbles:true}));""")
    exists(".scope-preview")
    assert js("return document.querySelector('.scope-preview').textContent.includes('b19ff6e1cf3c45cd')")
    click_button("Apply reviewed Scope")
    js("document.querySelector('.question-advice summary').click()")
    wait(lambda: js("return document.querySelector('.intelligence-monitor')?.textContent.includes('Backend · BM25')"), "BM25 monitor")
    screenshot("native-monitor")
    print("PASS compiled Tauri shell, real Core mission and R1 declaration, native participation, WebKitGTK worker, reviewed Scope and monitor")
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
