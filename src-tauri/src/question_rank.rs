// Fixed local vocabulary, one child, no shell or mission data in the request.
use serde_json::{json, Value};
use std::io::{Read, Write};
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::sync::Mutex;
use std::time::{Duration, Instant};

static ACTIVE: Mutex<Option<String>> = Mutex::new(None);
const VOCABULARY: &str = include_str!("../../src/features/intelligence/vocabulary.json");

#[tauri::command]
pub fn cancel_question_rank(id: String) {
    if let Ok(mut active) = ACTIVE.lock() {
        if active.as_ref() == Some(&id) { *active = None; }
    }
}

fn configured(name: &str) -> Result<PathBuf, String> {
    std::env::var_os(name).map(PathBuf::from).filter(|p| p.is_absolute())
        .ok_or_else(|| "Local model is not configured".to_string())
}

#[tauri::command]
pub async fn rank_local_questions(id: String, signal: String, intent: String, questions: Vec<String>) -> Result<Value, String> {
    if id.len() != 36 || !id.bytes().all(|b| b.is_ascii_hexdigit() || b == b'-') {
        return Err("Invalid request identity".into());
    }
    let vocabulary: Value = serde_json::from_str(VOCABULARY).map_err(|_| "Invalid vocabulary")?;
    let query = vocabulary["signals"].get(&signal).and_then(Value::as_str).ok_or("Unknown signal")?;
    let context = vocabulary["intents"].get(&intent).and_then(Value::as_str).ok_or("Unknown intent")?;
    let mut ids = questions.clone();
    ids.sort();
    if ids != ["association", "compare", "participation", "projection"] {
        return Err("Invalid question population".into());
    }
    let rows: Vec<_> = questions.iter().map(|q| json!({"id":q,"text":vocabulary["questions"][q]})).collect();
    let input = json!({"query":format!("{query} {context}"),"questions":rows}).to_string();
    let executable = configured("ORBITFABRIC_MINILM_PYTHON")?;
    let model = configured("ORBITFABRIC_MINILM_DIR")?;
    let deadline = Instant::now() + Duration::from_secs(5);
    *ACTIVE.lock().map_err(|_| "Ranker unavailable")? = Some(id.clone());
    let owner = id.clone();
    let outcome = tauri::async_runtime::spawn_blocking(move || -> Result<Value, String> {
        // Serialize process lifetimes even during rapid supersession.
        static PROCESS: Mutex<()> = Mutex::new(());
        let _slot = PROCESS.lock().map_err(|_| "Ranker unavailable")?;
        let current = || Instant::now() < deadline && ACTIVE.lock().is_ok_and(|v| v.as_ref() == Some(&owner));
        if !current() { return Err("Cancelled".into()); }
        let mut child = Command::new(executable).args(["-I", "-c", include_str!("question_rank.py")])
            .arg(model).env_clear().stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null())
            .spawn().map_err(|_| "Local model initialization failed")?;
        let completed = (|| -> Result<Value, String> {
            child.stdin.take().ok_or("Input unavailable")?.write_all(input.as_bytes()).map_err(|_| "Input failed")?;
            while current() {
                if let Some(status) = child.try_wait().map_err(|_| "Local model process failed")? {
                    if !status.success() { return Err("Local model scoring failed".into()); }
                    let mut output = Vec::new();
                    child.stdout.take().ok_or("Output unavailable")?.take(4097).read_to_end(&mut output).map_err(|_| "Output failed")?;
                    if output.len() > 4096 { return Err("Oversized model response".into()); }
                    return serde_json::from_slice(&output).map_err(|_| "Malformed model response".into());
                }
                std::thread::sleep(Duration::from_millis(10));
            }
            Err("Cancelled or deadline exceeded".into())
        })();
        if completed.is_err() { let _ = child.kill(); let _ = child.wait(); }
        completed
    }).await;
    cancel_question_rank(id);
    outcome.map_err(|_| "Ranker unavailable")?
}

#[cfg(test)]
mod tests {
    use super::*;

    fn questions() -> Vec<String> {
        ["participation", "projection", "association", "compare"]
            .iter().map(|q| q.to_string()).collect()
    }

    #[test]
    fn gateway_rejects_foreign_question_before_process_creation() {
        let rejected = tauri::async_runtime::block_on(rank_local_questions(
            "00000000-0000-4000-8000-000000000001".into(), "result".into(), "integration".into(), vec!["execution".into()]));
        assert_eq!(rejected.unwrap_err(), "Invalid question population");
    }

    #[test]
    #[ignore = "requires explicitly configured pinned local model and Python environment"]
    fn real_local_question_rank() {
        let rows = tauri::async_runtime::block_on(rank_local_questions(
            "00000000-0000-4000-8000-000000000002".into(), "result".into(), "integration".into(), questions())).unwrap();
        let scores = rows.as_array().unwrap();
        assert_eq!(scores.len(), 4);
        for (row, id) in scores.iter().zip(questions()) {
            assert_eq!(row["id"], id);
            assert!(row["score"].as_f64().unwrap().is_finite());
        }
        println!("Local MiniLM scores {rows}");
    }
}
