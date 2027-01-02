//! Bind a literal managed locator to the result of canonicalizing that very
//! locator. Never compare two arbitrary caller-provided strings as aliases.
use std::path::Path;

pub(crate) fn bound_locator(raw: &str, resolved: &Path) -> Option<String> {
    let canonical = resolved.to_str()?;
    if !resolved.is_absolute() {
        return None;
    }
    #[cfg(not(windows))]
    let matches = raw == canonical;
    #[cfg(windows)]
    let matches = {
        use std::os::windows::fs::MetadataExt;
        // Only a drive-qualified, already canonical spelling may gain the
        // verbatim prefix. No case folding, DOS device, UNC or stream aliases.
        let drive = raw.strip_prefix(r"\\?\").unwrap_or(raw);
        let bytes = drive.as_bytes();
        if bytes.len() < 3 || !bytes[0].is_ascii_alphabetic() || &bytes[1..3] != b":\\"
            || drive[3..].contains(['/', ':'])
            || (bytes.len() > 3 && drive[3..].split('\\').any(|part| {
                part.is_empty() || part.ends_with(['.', ' '])
            }))
        {
            return None;
        }
        let expected = format!(r"\\?\{drive}");
        // Check the actual ancestors as well. A reparse point is not an
        // alternate spelling, even if it happens to contain identical bytes.
        canonical == expected && Path::new(raw).ancestors().all(|p| {
            p.symlink_metadata().is_ok_and(|m| m.file_attributes() & 0x400 == 0)
        })
    };
    matches.then(|| raw.to_owned())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn native_binding_is_not_byte_or_case_equivalence() {
        // TEMP may be an 8.3 alias on Windows. Create the positive case
        // under its observed long drive name and test the alias separately.
        let temp = std::env::temp_dir();
        let physical = temp.canonicalize().unwrap();
        let base = physical.to_str().unwrap();
        #[cfg(windows)]
        let base = base.strip_prefix(r"\\?\").unwrap();
        let root = Path::new(base).join(format!("of-bind-{}", std::process::id()));
        fs::create_dir(&root).unwrap();
        let file = root.join("Case.txt");
        let other = root.join("Copy.txt");
        fs::write(&file, "same").unwrap();
        fs::copy(&file, &other).unwrap();
        let bind = |p: &Path| p.canonicalize().ok().and_then(|r| bound_locator(p.to_str().unwrap(), &r));
        let canonical = file.canonicalize().unwrap();
        assert_eq!(bind(&file).as_deref(), file.to_str());
        assert_eq!(bind(&canonical).as_deref(), canonical.to_str());
        assert_ne!(bind(&file), bind(&other));
        assert!(bind(&root.join("case.txt")).is_none());
        assert!(bind(&root.join("missing")).is_none());
        assert!(bind(&root.join(".").join("Case.txt")).is_none());
        assert!(bind(&file.join("../Copy.txt")).is_none());
        #[cfg(unix)]
        {
            let alias = root.join("alias");
            std::os::unix::fs::symlink(&file, &alias).unwrap();
            assert!(bind(&alias).is_none());
        }
        #[cfg(windows)]
        {
            assert_ne!(file.as_os_str(), canonical.as_os_str());
            if temp.as_os_str() != Path::new(base).as_os_str() && temp.as_os_str() != physical.as_os_str() {
                let alias = temp.join(root.file_name().unwrap()).join("Case.txt");
                assert_eq!(alias.canonicalize().unwrap(), canonical);
                assert!(bind(&alias).is_none());
                println!("Unbound TEMP alias {alias:?} for {canonical:?}");
            }
            assert!(bind(Path::new(&file.to_str().unwrap().replace('\\', "/"))).is_none());
            let junction = root.join("escape");
            let outside = root.parent().unwrap();
            assert!(std::process::Command::new("cmd.exe")
                .args(["/d", "/c", "mklink", "/J"]).arg(&junction).arg(outside)
                .status().unwrap().success());
            assert!(bind(&junction.join(root.file_name().unwrap()).join("Case.txt")).is_none());
            fs::remove_dir(junction).unwrap();
        }
        fs::remove_dir_all(root).unwrap();
    }
}

#[cfg(all(test, windows))]
#[test]
#[ignore = "requires isolated public Core and three verified installations"]
fn native_installed_observations() {
    use crate::{adapter_lifecycle, integration_files, integrations};
    use serde_json::{json, Value};
    use std::{env, fs, path::PathBuf};

    let root = PathBuf::from(env::var_os("R2_BENCH").unwrap());
    assert_eq!(PathBuf::from(env::var_os("ORBITFABRIC_STATE_DIR").unwrap()), root.join("state"));
    let core = crate::resolve_core_executable("orbitfabric".into()).unwrap().resolved_executable;
    let list = adapter_lifecycle::run_core_adapter_list(core.clone()).unwrap();
    let rows: Vec<Value> = serde_json::from_str(&list.stdout).unwrap();
    assert_eq!(rows.len(), 3);
    let mut reads = vec![];
    for row in rows {
        let id = row["instance_id"].as_str().unwrap();
        let verify = adapter_lifecycle::run_core_adapter_verify(core.clone(), id.into()).unwrap();
        let raw = row["manifest_path"].as_str().unwrap();
        let manifest = integration_files::read_integration_text_file(raw.into()).unwrap();
        let observed = json!(manifest);
        assert_ne!(observed["path"], raw);
        assert_eq!(observed["boundPath"], raw);
        let context = crate::managed_projection::projection_context(
            core.clone(), Some(row["execution_argv_prefix"][0].as_str().unwrap().into()), raw.into()
        ).unwrap();
        reads.push(json!({"verify": verify, "manifest": manifest, "context": context}));
    }
    let historical = Path::new(env!("CARGO_MANIFEST_DIR")).parent().unwrap()
        .join("tests").join("fixtures").join("sp3-r1").join("cosmos").join("integration_result.json");
    let moved = root.join("relocated").join("integration_result.json");
    let read = |file: &Path| {
        let path = file.to_str().unwrap().to_string();
        let bundle = integrations::read_integration_result_bundle(path.clone()).unwrap();
        let reference = integration_files::read_retained_reference(
            path, "21eafa806e7553eb9dccac89f9443c17079222731a2f36bc035aa1fc3db033ba".into(),
            "verification_projection/scenario_projection_accounting.json".into(),
            "f0e9459af501e2c6b161cd9c6349197ae20280d1e553d82867ef8b2ef3e11d39".into()
        ).unwrap();
        json!({"bundle":bundle,"reference":reference})
    };
    let report = json!({"list":list,"reads":reads,"historical":read(&historical),"moved":read(&moved)});
    fs::write(root.join("ev/native.json"), serde_json::to_vec_pretty(&report).unwrap()).unwrap();
}
