// Capture the bounded request produced by the real shell in this browser test only.
async function observeWorker(page) {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url, options) { super(url, options); this.source = url; this.settings = options; }
      postMessage(data, ...args) {
        if (data?.ticket?.version === 1 && data.authority?.declarations.length) {
          window.g1BenchmarkInput = { url: this.source, options: this.settings, data: structuredClone(data) };
        }
        super.postMessage(data, ...args);
      }
    };
  });
}
async function measureWorker(page) {
  return page.evaluate(async () => {
    const {url, options, data} = window.g1BenchmarkInput;
    const run = worker => new Promise((resolve,reject) => {
      const timer=setTimeout(()=>reject(Error("Benchmark timeout")),2000);
      worker.onmessage = ({data:reply}) => {
        clearTimeout(timer);
        if (reply.ticket.requestId !== data.ticket.requestId) reject(Error("Wrong ticket"));
        else resolve();
      };
      worker.onerror = () => {clearTimeout(timer);reject(Error("Worker failed"));};
      worker.postMessage(data);
    });
    const cold=[], warm=[];
    for (let i=0;i<12;i++) {
      const start=performance.now(), worker=new Worker(url,options);
      try { await run(worker); cold.push(performance.now()-start); } finally { worker.terminate(); }
    }
    const worker=new Worker(url,options);
    try {
      await run(worker);
      for (let i=0;i<100;i++) { const start=performance.now(); await run(worker); warm.push(performance.now()-start); }
    } finally { worker.terminate(); }
    function summary(values) {
      values.sort((a,b)=>a-b);
      return { samples:values.length,p50_ms:values[Math.ceil(.50*values.length)-1],p95_ms:values[Math.ceil(.95*values.length)-1] };
    }
    return {cold:summary(cold),warm:summary(warm),declarations:data.authority.declarations.length,
      eligibleResultBindings:data.authority.declarations.reduce((n,d)=>n+d.results.length,0),
      orderedEvents:data.events.length,questionCandidates:data.questions.length,requestBytes:new TextEncoder().encode(JSON.stringify(data)).length,
      pageHeapBytes:performance.memory?.usedJSHeapSize??null,browser:navigator.userAgent};
  });
}
module.exports={observeWorker,measureWorker};
