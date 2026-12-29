import { AsyncLocalStorage } from "node:async_hooks";

const scope = new AsyncLocalStorage<AbortSignal>();

/** Runs `work` so the runtimes it calls can stop when `signal` aborts. */
export function withEnvoyAiCancel<T>(signal: AbortSignal, work: () => Promise<T>): Promise<T> {
  return scope.run(signal, work);
}

export function envoyAiCancelSignal(): AbortSignal | undefined {
  return scope.getStore();
}

/** Calls `cancel` if the current EnvoyAI reply is stopped; returns a release function. */
export function onEnvoyAiCancel(cancel: () => unknown): () => void {
  const signal = scope.getStore();
  if (!signal) return () => undefined;
  const run = () => void Promise.resolve().then(cancel).catch(() => undefined);
  if (signal.aborted) run();
  else signal.addEventListener("abort", run, { once: true });
  return () => signal.removeEventListener("abort", run);
}

/** Wraps a step so it refuses to run once the current EnvoyAI reply is stopped. */
export function unlessEnvoyAiCancelled<A extends unknown[], R>(step: (...args: A) => Promise<R>): (...args: A) => Promise<R> {
  const signal = scope.getStore();
  if (!signal) return step;
  return async (...args) => {
    if (signal.aborted) throw new Error("EnvoyAI reply stopped");
    return step(...args);
  };
}
