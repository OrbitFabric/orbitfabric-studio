"""Verify the RF-03A native matrix against independent expected states."""
from pathlib import Path
import json
import sys

root = Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).parent / "native"
cases = {
    "valid": ("schema valid", "SCHEMA VALID"),
    "invalid": ("invalid", "bindings"),
    "digest": ("integrity error", "SHA-256"),
    "escape": ("integrity error", "outside package root"),
    "denied": ("validator error", "Cannot read Profile schema"),
    "missing": ("schema unavailable", "Missing Profile schema"),
    "unknown": ("unsupported schema", "No offline validator"),
    "changed-profile": ("invalid", "bindings"),
    "changed-schema": ("integrity error", "SHA-256"),
}
pins = {
    "fprime": ("d9749ea105a5b0464dcf58bfaa69536bd2a16eddaeda8e6b39daee9efbc9bfd6", "18758f80ce24a5a4777452daa21d8dbb28acc2c0ff16dffb745a4a01b87f01fa", "74c8afca41223417a5c424d847cda92fdcc8fd78ed188b8547f811df0307dc24"),
    "cosmos": ("62570e5312868867c2272d0b34a9dae46028331bc916bdb8a00e7602ed4cc4b1", "7bb1cc44bf3188be1361a22d6d021f614f27716c9af9044de596709be6b6a3a0", "3ac68f9bace16775812a9b3bbe17650c9e26a9e09e4d50b49f99b31322c08b41"),
}
if not __debug__:
    raise RuntimeError("Run without -O")
for lane, (manifest, schema, profile) in pins.items():
    for case, (status, reason) in cases.items():
        path = root / (lane + "-" + case + ".json")
        d = json.loads(path.read_bytes())
        assert (d["case"], d["lane"]) == (case,lane)
        assert d["origin"].rstrip("/") == "tauri://localhost"
        assert d["identity"] == "dark-dimmed"
        assert d["status"]==status and reason in d["card"] and "EvalError" not in d["card"]
        assert d["runDisabled"] and d["authDisabled"]
        assert (d["declared"]==schema)==(case!="unknown")
        assert (d["profile"]==profile)==(case not in ("invalid","changed-profile"))
        if case in ("valid", "invalid") or case.startswith("changed-"):
            assert d["manifest"]==manifest
        if case.startswith("changed-"):
            assert "Execution authorized" in d["before"] and d["output"]==[]
        assert path.with_suffix(".png").read_bytes().startswith(b"\x89PNG")
        print(lane,case,status,"PASS")
