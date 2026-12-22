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
