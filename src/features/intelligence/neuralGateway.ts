import { invoke } from "@tauri-apps/api/core";
import { candidates, compareScore, type Intent, type Ranked, type Signal } from "./ranking";
import { completeScores } from "./protocol";

export type NeuralResult = { rows?: Ranked[]; status: string };
type Invoke = typeof invoke;
export async function rankLocal(id: string, signal: Signal, intent: Intent, abort: AbortSignal, call: Invoke = invoke): Promise<NeuralResult> {
  if (abort.aborted) return { status: "Cancelled" };
  let timer: ReturnType<typeof setTimeout>;
  let cancel!: () => void;
  const stopped = new Promise<NeuralResult>(resolve => {
    function stop(status: string) {
      void call("cancel_question_rank", { id }).catch(() => undefined);
      resolve({ status });
    }
    cancel = () => stop("Cancelled");
    abort.addEventListener("abort", cancel, { once: true });
    timer = setTimeout(() => stop("Local model deadline exceeded"), 5000);
  });
  const result = call<unknown>("rank_local_questions", { id, signal, intent, questions: candidates }).then(value =>
    completeScores(value, candidates) ? { rows: [...value].sort(compareScore), status: "Local MiniLM ONNX" }
      : { status: "Malformed local model reply" }
  ).catch(() => ({ status: "Local model unavailable or scoring failed" }));
  try { return await Promise.race([stopped, result]); }
  finally { clearTimeout(timer!); abort.removeEventListener("abort", cancel); }
}
