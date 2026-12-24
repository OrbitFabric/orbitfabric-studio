// The same process environment as list, verify and Mission export. Never resolve an
// adapter by name. Only Core interprets the installed record and spawns the adapter.
use super::{canonicalize_executable, display_path, run_core_command, CoreInvocationResult};
use serde::Deserialize;
use std::path::Path;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Request {
    operation: String,
    input_set_manifest_path: String,
    profile_path: String,
    output_dir: String,
    #[serde(default)]
    operation_inputs: Vec<Binding>,
}
#[derive(Deserialize)]
struct Binding {
    role: String,
    path: String,
}

fn exact(path: &str) -> Result<(), String> {
    if !Path::new(path).is_absolute()
        || display_path(&canonicalize_executable(Path::new(path))?) != path
    {
        return Err(format!("Missing or changed absolute path: {path}"));
    }
    Ok(())
}

#[tauri::command]
pub(crate) async fn execute_installed(
    executable: String,
    instance_id: String,
    request: Request,
) -> Result<CoreInvocationResult, String> {
    tauri::async_runtime::spawn_blocking(move || execute(executable, instance_id, request))
        .await
        .map_err(|e| e.to_string())?
}

fn execute(
    executable: String,
    instance_id: String,
    request: Request,
) -> Result<CoreInvocationResult, String> {
    exact(&executable)?;
    exact(&request.input_set_manifest_path)?;
    exact(&request.profile_path)?;
    if instance_id.is_empty() || instance_id.starts_with('-') || request.operation.is_empty() {
        return Err("Missing operation or invalid instance".into());
    }
    let mut args = vec![
        "adapter",
        "execute",
        &instance_id,
        "--operation",
        &request.operation,
        "--input-set-manifest",
        &request.input_set_manifest_path,
        "--profile",
        &request.profile_path,
    ];
    let binding;
    match request.operation_inputs.as_slice() {
        [] => {}
        [b] if b.role == "scenario" => {
            exact(&b.path)?;
            binding = format!("scenario={}", b.path);
            args.extend(["--operation-input", &binding]);
        }
        _ => return Err("Unsupported or duplicate operation inputs".into()),
    }
    args.extend(["--output-dir", &request.output_dir, "--json"]);
    run_core_command(executable, "adapter-execute", &args, None)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn unavailable_core_never_uses_path() {
        assert!(exact("orbitfabric").is_err());
        assert!(exact("/missing/session/orbitfabric").is_err());
    }
}

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct ProjectionContext {
    core_sha256: String,
    endpoint_sha256: Option<String>,
    state_override: Option<String>,
    manifest_sha256: String,
}

fn digest(path: &str) -> Result<String, String> {
    exact(path)?;
    std::fs::read(path)
        .map(|data| super::integrations::sha256_hex(&data))
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub(crate) fn projection_context(
    executable: String,
    endpoint: Option<String>,
    manifest: String,
) -> Result<ProjectionContext, String> {
    Ok(ProjectionContext {
        core_sha256: digest(&executable)?,
        endpoint_sha256: endpoint.as_deref().map(digest).transpose()?,
        state_override: std::env::var("ORBITFABRIC_STATE_DIR").ok(),
        manifest_sha256: digest(&manifest)?,
    })
}

// Exclusive, non-recursive creation. Never remove an earlier attempt.
#[tauri::command]
pub(crate) fn reserve_projection_output(root: String, attempt: String) -> Result<String, String> {
    let parent = super::canonicalize_existing_dir(&root)?;
    if display_path(&parent) != root
        || !attempt.starts_with("projection-")
        || !attempt
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '-')
    {
        return Err("Invalid attempt or changed output root".into());
    }
    let dir = parent.join(attempt);
    std::fs::create_dir(&dir).map_err(|e| format!("Cannot reserve fresh output: {e}"))?;
    Ok(display_path(&dir))
}

#[test]
fn existing_attempt_is_never_reused() {
    let dir = std::env::temp_dir().canonicalize().unwrap();
    let name = format!("projection-test-{}", std::process::id());
    let root = display_path(&dir);
    let output = reserve_projection_output(root.clone(), name.clone()).unwrap();
    assert!(reserve_projection_output(root.clone(), name).is_err());
    assert!(reserve_projection_output(root, "projection-../escape".into()).is_err());
    std::fs::remove_dir(output).unwrap();
}

#[tauri::command]
pub(crate) fn projection_result_exists(output_dir: String) -> bool {
    Path::new(&output_dir)
        .join("integration_result.json")
        .exists()
}
