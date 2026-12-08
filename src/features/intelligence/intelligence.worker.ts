import { score, type Request } from "./protocol";
self.onmessage = ({ data }: MessageEvent<Request>) => self.postMessage(score(data));
