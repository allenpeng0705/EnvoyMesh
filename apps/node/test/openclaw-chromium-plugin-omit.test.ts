import { describe, expect, it } from "vitest";
import {
  enableOpenClawExtensionPluginViaRuntime,
  installOpenClawExtensionPluginViaRuntime,
  isOmittedChromiumBrowserPlugin,
  type OpenClawPluginContext,
} from "../src/node-service-openclaw-plugins.js";

const ctx: OpenClawPluginContext = {
  resolveOpenClawWorkspaceDir: () => "/tmp/unused-openclaw-workspace",
  resolveOpenClawDir: () => null,
  stopOpenClaw: async () => {},
  startOpenClaw: async () => true,
};

describe("OpenClaw Chromium browser plugin omit", () => {
  it("refuses to enable the Chromium browser plugin", async () => {
    const result = await enableOpenClawExtensionPluginViaRuntime(ctx, "browser");
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/Oasis/);
  });

  it("refuses to install the Chromium browser plugin", async () => {
    const result = await installOpenClawExtensionPluginViaRuntime(ctx, "@openclaw/browser");
    expect(result.ok).toBe(false);
    expect(result.message).toMatch(/Oasis/);
  });

  it("matches only Chromium browser plugin specs", () => {
    for (const spec of [
      "browser",
      "@openclaw/browser-plugin",
      "npm:@openclaw/browser-plugin@1.2.3",
      "./extensions/browser/",
      "C:\\openclaw\\extensions\\browser",
    ]) {
      expect(isOmittedChromiumBrowserPlugin(spec)).toBe(true);
    }
    for (const spec of ["@acme/browser", "browser-tools", "tavily", "/opt/plugins/browser"]) {
      expect(isOmittedChromiumBrowserPlugin(spec)).toBe(false);
    }
  });
});
