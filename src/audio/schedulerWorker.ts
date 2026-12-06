// Timer in a Worker so background throttling of the main thread doesn't delay scheduling.
let timer: ReturnType<typeof setInterval> | null = null;

self.onmessage = (e: MessageEvent<{ type: 'start' | 'stop'; interval?: number }>) => {
  if (e.data.type === 'start') {
    if (timer) clearInterval(timer);
    timer = setInterval(() => self.postMessage('tick'), e.data.interval ?? 25);
  } else if (timer) {
    clearInterval(timer);
    timer = null;
  }
};
