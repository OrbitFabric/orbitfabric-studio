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
                "http://127.0.0.1:4460" + path,
                None if body is None else json.dumps(body).encode(),
                headers={"Content-Type": "application/json"},
                method=method,
            ),
            timeout=120,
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
    for i in range(240):
        if fn():
            return
        time.sleep(0.25)
    raise RuntimeError(js("return document.body.innerText")[:3200])


try:
    import hashlib, base64, tempfile

    sha = lambda path: hashlib.sha256(path.read_bytes()).hexdigest()
    temp = tempfile.TemporaryDirectory()
    cases = []
    wait(lambda: js("return !!document.querySelector('.launcher-panel')"))
    for lane, original in [("fprime", fp), ("cosmos", cosmos)]:

        profile = (
            ref
            / "engineering-stories/01-one-contract-flight-ground/reference-project/profiles"
            / (lane + ".yaml")
        )
        for case, expected in [
            ("changed-profile", "invalid"),
            ("changed-schema", "integrity error"),
        ]:
            root = Path(temp.name) / lane / case
            root.mkdir(parents=True)
            manifest = json.loads(original.read_bytes())
            spec = manifest["profile_schemas"][0]
            source = original.parent / spec["path"]
            assert sha(source) == spec["sha256"]
            m = root / original.name
            m.write_bytes(original.read_bytes())
            schema = root / spec["path"]
            schema.parent.mkdir()
            schema.write_bytes(source.read_bytes())
            doc = root / profile.name
            doc.write_bytes(profile.read_bytes())
            m = str(m)
            cases.append(
                (
                    lane,
                    case,
                    expected,
                    m,
                    doc,
                    manifest["integration"]["id"],
                    spec["sha256"],
                )
            )
    js(
        """localStorage.setItem('orbitfabric-studio.recent-missions',JSON.stringify([arguments[0]]));localStorage.setItem('orbitfabric-studio.integration-packages',JSON.stringify(arguments[1]));""",
        str(ref),
        sorted({c[3] for c in cases}),
    )
    req("POST", p + "/refresh", {})
    wait(lambda: js("return !!document.querySelector('.recent-mission')"))
    js("document.querySelector('.recent-mission').click()")
    wait(
        lambda: js(
            "return [...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Integrations')"
        )
    )
    js(
        "[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Integrations').click()"
    )
    for lane, case, expected, m, doc, identity, digest in cases:
        dest = doc.parent / "output"
        dest.mkdir()
        js(
            """localStorage.setItem('orbitfabric-studio.integration-output-dirs',JSON.stringify({[arguments[0]]:arguments[1]}))""",
            identity,
            str(dest),
        )
        print(lane, case, flush=True)
        js(
            """localStorage.setItem('orbitfabric-studio.integration-profiles',JSON.stringify({[arguments[0]]:arguments[1]}))""",
            identity,
            str(doc),
        )
        wait(
            lambda: js(
                "return [...document.querySelectorAll('option')].some(o=>o.value===arguments[0])",
                m,
            )
        )
        js(
            "const s=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value===arguments[0]));s.value='';s.dispatchEvent(new Event('change',{bubbles:true}))",
            m,
        )
        wait(lambda: js("return !document.querySelector('.integration-run-row')"))
        js(
            "const s=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.value===arguments[0]));s.value=arguments[0];s.dispatchEvent(new Event('change',{bubbles:true}))",
            m,
        )
        wait(
            lambda: js(
                "return [...document.querySelectorAll('.integration-path')].some(x=>x.title===arguments[0])",
                str(doc),
            )
        )
        js(
            "[...document.querySelectorAll('button')].find(x=>x.textContent.includes('Prepare Core Input Set')).click()"
        )
        wait(
            lambda: js(
                "return [...document.querySelectorAll('button')].some(x=>x.textContent.includes('Regenerate Core Input Set'))"
            )
        )
        if lane == "cosmos":
            wait(lambda: js("return [...document.querySelectorAll('.projection-binding button')].some(b=>b.textContent.includes('payload_stop_acquisition_verification.yaml'))"))
            js("[...document.querySelectorAll('.projection-binding button')].find(b=>b.textContent.includes('payload_stop_acquisition_verification.yaml')).click()")
            wait(lambda: js("return [...document.querySelectorAll('button')].some(x=>x.textContent==='Bind Scenario')"))
            js("[...document.querySelectorAll('button')].find(x=>x.textContent==='Bind Scenario').click()")
        wait(lambda: js("return !document.querySelector('.execution-trust button').disabled"))
        js("document.querySelector('.execution-trust button').click()")
        wait(
            lambda: js(
                "return !document.querySelector('.integration-run-row > button').disabled"
            )
        )
        before = js("return document.querySelector('.integration-run-row').innerText")
        if case == "changed-profile":
            doc.write_text(doc.read_text().split("\nbindings:")[0] + "\n")
        else:
            path = (
                doc.parent
                / json.loads(Path(m).read_text())["profile_schemas"][0]["path"]
            )
            path.write_bytes(path.read_bytes() + b" ")
        js("document.querySelector('.integration-run-row > button').click()")
        wait(
            lambda: js(
                "return document.body.innerText.includes('Profile or schema changed')"
            )
        )
        data = js(
            """const card=[...document.querySelectorAll('.integration-card')].find(x=>x.querySelector('h2')?.textContent.includes('Projection Profile'));
    card.scrollIntoView({block:'center'});
    return {identity:document.documentElement.dataset.studioVisualIdentity,origin:location.href,card:card.innerText,status:card.querySelector('.status-pill').innerText.toLowerCase(),runDisabled:document.querySelector('.integration-run-row > button').disabled,authDisabled:document.querySelector('.execution-trust button').disabled}"""
        )
        data.update(
            before=before,
            output=list(dest.iterdir()),
            lane=lane,
            case=case,
            profile=sha(doc),
            declared=digest,
            manifest=sha(Path(m)),
        )
        print(data, flush=True)
        name = str(out / (lane + "-" + case))
        Path(name + ".json").write_text(json.dumps(data, indent=2))
        Path(name + ".png").write_bytes(base64.b64decode(req("GET", p + "/screenshot")))
        assert (
            data["identity"] == "dark-dimmed"
            and data["origin"].startswith("tauri://localhost")
            and data["status"] == expected
            and data["runDisabled"]
            and data["authDisabled"]
            and not data["output"]
        )
        if case == "invalid":
            assert "bindings" in data["card"]
finally:
    req("DELETE", p)
