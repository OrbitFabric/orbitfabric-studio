import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import { RevisionGuard, validReply, type Reply, type Request } from "./protocol";

export type Input = Omit<Request, "ticket"> & { sessionId: string; generation: number };
export function useRanking(input: Input | null, guard: RefObject<RevisionGuard>) {
  const worker = useRef<Worker | null>(null);
  const [state, setState] = useState<{ input: Input; reply?: Reply; error?: string } | null>(null);
  useLayoutEffect(() => {
    if (!input) return;
    const ticket = guard.current.begin(input.sessionId, input.generation);
    const request: Request = { ...input, ticket };
    let timer: ReturnType<typeof setTimeout>;
    function fail(message: string) {
      if (!guard.current.accepts(ticket)) return;
      clearTimeout(timer);
      guard.current.reset();
      worker.current?.terminate();
      worker.current = null;
      setState({ input: input!, error: message });
    }
    try {
      worker.current ??= new Worker(new URL("./intelligence.worker.ts", import.meta.url), { type: "module" });
      worker.current.onmessage = ({ data }) => {
        if (!guard.current.accepts(ticket) || data?.ticket?.requestId !== ticket.requestId) return;
        if (!validReply(guard.current, request, data)) return fail("Invalid worker reply");
        clearTimeout(timer);
        setState({ input, reply: data });
      };
      worker.current.onerror = () => fail("Local worker unavailable");
      worker.current.onmessageerror = () => fail("Unreadable worker reply");
      timer = setTimeout(() => fail("Local worker deadline exceeded"), 1000);
      worker.current.postMessage(request);
    } catch { fail("Local worker unavailable"); }
    return () => { clearTimeout(timer); guard.current.reset(); };
  }, [input]);
  useLayoutEffect(() => {
    if (!input) { worker.current?.terminate(); worker.current = null; }
  }, [!!input]);
  useLayoutEffect(() => () => worker.current?.terminate(), []);
  return state?.input === input ? state : null;
}
