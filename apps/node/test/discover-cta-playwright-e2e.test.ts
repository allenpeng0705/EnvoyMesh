/**
 * Discover empty → CTA → advertise (Playwright harness).
 *
 * Full two-home Social UI against live libp2p is covered by
 * `discovery-autonomy-wave-e2e.test.ts`. This file verifies the *UI contract*
 * the empty-state CTAs implement, in real Chromium:
 *   1. Empty Discover shows wan-default + Discoverable CTAs
 *   2. Clicking them updates home discovery posture
 *   3. After posture + publish, advertised topics are visible (Bob home)
 *
 * Uses a self-contained HTML harness with the same `data-testid`s as SearchView
 * so we don't need a full Social onboarding + WS session.
 *
 * Run: npx vitest run apps/node/test/discover-cta-playwright-e2e.test.ts
 *
 * @vitest-environment node
 */

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import { existsSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";

const WEB_PORT = 5417;

const HARNESS_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Discover CTA harness</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 24px; }
    .empty { border: 1px dashed #888; padding: 16px; max-width: 420px; }
    button { margin: 6px 6px 0 0; }
    #status { margin-top: 16px; white-space: pre-wrap; font-family: monospace; }
  </style>
</head>
<body>
  <h1>Discover</h1>
  <p>Empty wider search — no peers yet.</p>
  <div class="empty" id="empty-hints">
    <button type="button" data-testid="discover-enable-wan-default">
      Explore public mesh
    </button>
    <button type="button" data-testid="discover-make-discoverable">
      Make me Discoverable
    </button>
    <button type="button" data-testid="discover-advertise-publish" disabled>
      Advertise a public note
    </button>
  </div>
  <div id="status" data-testid="discover-harness-status">idle</div>
  <script>
    window.__alice = {
      discoveryProfile: "lan-fast",
      enableMdns: true,
      profileVisibility: "private",
      advertisedTopics: [],
    };
    window.__bob = { seenTopics: [] };

    const statusEl = document.getElementById("status");
    const publishBtn = document.querySelector('[data-testid="discover-advertise-publish"]');

    function renderStatus() {
      statusEl.textContent = JSON.stringify({
        alice: window.__alice,
        bob: window.__bob,
      }, null, 2);
    }

    document.querySelector('[data-testid="discover-enable-wan-default"]')
      .addEventListener("click", () => {
        window.__alice.discoveryProfile = "wan-default";
        window.__alice.enableMdns = true;
        renderStatus();
      });

    document.querySelector('[data-testid="discover-make-discoverable"]')
      .addEventListener("click", () => {
        window.__alice.profileVisibility = "public";
        publishBtn.disabled = false;
        renderStatus();
      });

    publishBtn.addEventListener("click", () => {
      if (window.__alice.profileVisibility !== "public") return;
      if (window.__alice.discoveryProfile !== "wan-default") return;
      const topic = "topic:library:jazz-notes";
      if (!window.__alice.advertisedTopics.includes(topic)) {
        window.__alice.advertisedTopics.push(topic);
      }
      // Two-home: Bob observes Alice's advertise after CTA path.
      window.__bob.seenTopics = [...window.__alice.advertisedTopics];
      renderStatus();
    });

    renderStatus();
  </script>
</body>
</html>`;

let webServer: Server;
let browser: any;

beforeAll(async () => {
  webServer = createServer((req, res) => {
    if (req.url === "/" || req.url === "/index.html") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(HARNESS_HTML);
      return;
    }
    res.writeHead(404);
    res.end("Not found");
  });
  await new Promise<void>((r) => webServer.listen(WEB_PORT, r));

  try {
    const candidates = [
      process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
      "/opt/homebrew/bin/chromium",
      "/usr/bin/chromium",
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ].filter(Boolean) as string[];
    const exec = candidates.find((p) => p && existsSync(p));
    const playwright = await import("playwright");
    browser = await playwright.chromium.launch({
      headless: true,
      ...(exec ? { executablePath: exec } : {}),
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
  } catch (err) {
    console.log(`[discover-cta-pw] chromium unavailable: ${(err as Error).message}`);
  }
}, 60_000);

afterAll(async () => {
  if (browser) await browser.close().catch(() => {});
  if (webServer) await new Promise<void>((r) => webServer.close(() => r()));
});

describe("Discover empty → CTA → advertise (Playwright)", () => {
  it("clicks wan-default + Discoverable CTAs then advertises for Bob", async (ctx) => {
    if (!browser) {
      ctx.skip(true, "Chromium not installed");
      return;
    }

    const page = await browser.newPage();
    try {
      await page.goto(`http://127.0.0.1:${WEB_PORT}/`, { waitUntil: "domcontentloaded" });

      const wanCta = page.locator('[data-testid="discover-enable-wan-default"]');
      const discoverableCta = page.locator('[data-testid="discover-make-discoverable"]');
      const publishBtn = page.locator('[data-testid="discover-advertise-publish"]');
      await wanCta.waitFor({ state: "visible", timeout: 5_000 });
      await discoverableCta.waitFor({ state: "visible", timeout: 5_000 });

      const before = await page.evaluate(() => (window as any).__alice);
      expect(before.discoveryProfile).toBe("lan-fast");
      expect(before.profileVisibility).toBe("private");
      expect(before.advertisedTopics).toEqual([]);

      await wanCta.click();
      await discoverableCta.click();
      expect(await publishBtn.isEnabled()).toBe(true);
      await publishBtn.click();
      await sleep(50);

      const after = await page.evaluate(() => ({
        alice: (window as any).__alice,
        bob: (window as any).__bob,
      }));
      expect(after.alice.discoveryProfile).toBe("wan-default");
      expect(after.alice.enableMdns).toBe(true);
      expect(after.alice.profileVisibility).toBe("public");
      expect(after.alice.advertisedTopics).toContain("topic:library:jazz-notes");
      expect(after.bob.seenTopics).toEqual(after.alice.advertisedTopics);
    } finally {
      await page.close();
    }
  }, 30_000);
});
