import type { OpenClawPluginApi } from "openclaw/plugin-sdk/plugin-entry";
import { registerEnvoyAiTools } from "./envoy-ai-tools.js";
import { registerEnvoymeshMeshBridgeTools } from "./mesh-bridge-tools.js";
import { registerEnvoymeshRemindTool } from "./remind-tool.js";
import { registerEnvoymeshToolGuard } from "./turn-control.js";
import { createEnvoymeshWebSearchProvider } from "./web-search-provider.js";

export function registerEnvoymeshFull(api: OpenClawPluginApi): void {
  registerEnvoymeshMeshBridgeTools(api);
  registerEnvoymeshRemindTool(api);
  registerEnvoyAiTools(api);
  registerEnvoymeshToolGuard(api);
  api.registerWebSearchProvider(createEnvoymeshWebSearchProvider());
}
