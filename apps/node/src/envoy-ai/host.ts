import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { hasProfileDir } from "../product-store-availability.js";
import { EnvoyAiService } from "./service.js";

const services = new WeakMap<object, EnvoyAiService>();

export function envoyAiFor(host: any): EnvoyAiService {
  let service = services.get(host);
  if (!service) {
    const dir = hasProfileDir(host._productDir)
      ? resolve(host._productDir)
      : join(tmpdir(), `envoymesh-envoy-ai-${process.pid}`);
    service = new EnvoyAiService({
      dir,
      deps: () => host._openClawRuntimeDeps(),
      state: host._openClawState,
      turnContext: () => host._runOwnerAgentTurnContext(),
      approvals: () => host._approvalQueue,
      config: host._configStore,
      emitProgress: (progress) => host.emit("envoyai:progress", progress),
      clearThread: (threadKey) => host.clearChatHistory(threadKey),
      decide: (id, approve) => (approve ? host.approvePendingApproval(id) : host.rejectPendingApproval(id)),
    });
    services.set(host, service);
  }
  return service;
}
