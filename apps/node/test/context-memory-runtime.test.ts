import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createContextMemoryRuntime, openClawMemoryMdPath } from "../src/context-memory-runtime.js";

describe("context-memory-runtime native", () => {
  const dirs: string[] = [];
  afterEach(async () => {
    await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })));
  });

  it("off until enabled; ready after native open; recall/remember", async () => {
    const profile = await mkdtemp(join(tmpdir(), "cm-rt-"));
    dirs.push(profile);
    let settings = { enabled: false, backend: "native" as const };
    const rt = createContextMemoryRuntime({
      profileDir: profile,
      getSettings: () => settings,
    });
    await rt.applySettings(settings);
    expect(rt.status()).toBe("off");
    expect(await rt.recallForTurn("dark")).toBe("");

    settings = { enabled: true, backend: "native" };
    await rt.applySettings(settings);
    expect(rt.status()).toBe("ready");
    await rt.rememberFromTurn({ userText: "I prefer dark mode in the editor" });
    const section = await rt.recallForTurn("dark mode preference");
    expect(section).toMatch(/dark mode/i);
  });

  it("disable clears ready state", async () => {
    const profile = await mkdtemp(join(tmpdir(), "cm-rt-off-"));
    dirs.push(profile);
    const rt = createContextMemoryRuntime({
      profileDir: profile,
      getSettings: () => ({ enabled: true, backend: "native" }),
    });
    await rt.applySettings({ enabled: true, backend: "native" });
    expect(rt.status()).toBe("ready");
    await rt.applySettings({ enabled: false, backend: "native" });
    expect(rt.status()).toBe("off");
    expect(rt.snapshot().enabled).toBe(false);
    expect(await rt.recallForTurn("anything")).toBe("");
  });

  it("namespace switch uses isolated banks", async () => {
    const profile = await mkdtemp(join(tmpdir(), "cm-rt-ns-"));
    dirs.push(profile);
    const rt = createContextMemoryRuntime({
      profileDir: profile,
      getSettings: () => ({ enabled: true, backend: "native" }),
    });
    await rt.applySettings({ enabled: true, backend: "native" });
    await rt.rememberFromTurn({ userText: "I prefer personal woodworking hobbies" });
    await rt.applySettings({ enabled: true, backend: "native", namespace: "work" });
    expect(await rt.recallForTurn("woodworking")).toBe("");
    await rt.rememberFromTurn({ userText: "I prefer Kubernetes for work deploys" });
    const workHit = await rt.recallForTurn("Kubernetes work");
    expect(workHit).toMatch(/Kubernetes/i);
    await rt.applySettings({ enabled: true, backend: "native" });
    expect(await rt.recallForTurn("woodworking")).toMatch(/woodworking/i);
  });

  it("MEMORY.md seed is one-shot per namespace", async () => {
    const profile = await mkdtemp(join(tmpdir(), "cm-rt-seed-"));
    dirs.push(profile);
    const mdPath = openClawMemoryMdPath(profile);
    await mkdir(join(profile, "openclaw-workspace"), { recursive: true });
    await writeFile(mdPath, "- Prefer concise answers always\n- Another durable seed line here\n", "utf8");

    const persisted: Array<Record<string, unknown>> = [];
    const rt = createContextMemoryRuntime({
      profileDir: profile,
      getSettings: () => ({ enabled: true, backend: "native" }),
      patchSettings: async (partial) => {
        persisted.push({ ...partial });
      },
    });
    await rt.applySettings({ enabled: true, backend: "native" });
    const first = await rt.maybeSeedMemoryMd(mdPath);
    expect(first.seeded).toBe(true);
    expect(first.count).toBeGreaterThan(0);
    expect(persisted.some((p) => typeof p.memorySeededAt === "string")).toBe(true);

    // Simulate settings after seed persist
    const seededAt = String(persisted[0]!.memorySeededAt);
    await rt.applySettings({
      enabled: true,
      backend: "native",
      memorySeededAt: seededAt,
      memorySeededAtByNamespace: { default: seededAt },
    });
    const second = await rt.maybeSeedMemoryMd(mdPath);
    expect(second.seeded).toBe(false);

    await rt.applySettings({ enabled: true, backend: "native", namespace: "work" });
    const workSeed = await rt.maybeSeedMemoryMd(mdPath);
    expect(workSeed.seeded).toBe(true);
  });

  it("list/forget/pin on native facts", async () => {
    const profile = await mkdtemp(join(tmpdir(), "cm-rt-crud-"));
    dirs.push(profile);
    const rt = createContextMemoryRuntime({
      profileDir: profile,
      getSettings: () => ({ enabled: true, backend: "native" }),
    });
    await rt.applySettings({ enabled: true, backend: "native" });
    await rt.rememberFromTurn({ userText: "Remember that my name is Casey" });
    const facts = await rt.listFacts();
    expect(facts.length).toBeGreaterThan(0);
    const id = facts[0]!.id;
    expect(await rt.pin(id, true)).toBe(true);
    expect(await rt.forget(id)).toBe(true);
    expect(await rt.listFacts()).toEqual([]);
  });

  it("openviking unreachable → error (not ready)", async () => {
    const profile = await mkdtemp(join(tmpdir(), "cm-ov-"));
    dirs.push(profile);
    const rt = createContextMemoryRuntime({
      profileDir: profile,
      getSettings: () => ({
        enabled: true,
        backend: "openviking",
        endpoint: "http://127.0.0.1:1",
      }),
    });
    await rt.applySettings({
      enabled: true,
      backend: "openviking",
      endpoint: "http://127.0.0.1:1",
    });
    expect(rt.status()).toBe("error");
    expect(rt.status()).not.toBe("installing");
    expect(await rt.recallForTurn("x")).toBe("");
    expect(rt.snapshot().summary).toMatch(/usual memory path/i);
  });

  it("openviking BYO ready reuses session across applySettings", async () => {
    const profile = await mkdtemp(join(tmpdir(), "cm-ov-ready-"));
    dirs.push(profile);
    let sessionCreates = 0;
    const ovFetch = async (url: string | URL, init?: RequestInit) => {
      const u = String(url);
      if (u.endsWith("/ready") || u.endsWith("/health")) {
        return new Response(JSON.stringify({ ready: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (u.endsWith("/api/v1/sessions") && init?.method === "POST") {
        sessionCreates++;
        return new Response(JSON.stringify({ result: { session_id: "keep-me" } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (u.includes("/messages") || u.includes("/commit")) {
        return new Response(JSON.stringify({}), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (u.includes("/search/search")) {
        return new Response(JSON.stringify({ result: { context: "ov-ctx" } }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      if (u.includes("/search/find")) {
        return new Response(
          JSON.stringify({ result: { memories: [{ uri: "viking://f1", abstract: "Fact one" }] } }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response("{}", { status: 404 });
    };
    const settings = {
      enabled: true,
      backend: "openviking" as const,
      endpoint: "http://ov.test",
    };
    const rt = createContextMemoryRuntime({
      profileDir: profile,
      getSettings: () => settings,
      ovFetch: ovFetch as typeof fetch,
    });
    await rt.applySettings(settings);
    expect(rt.status()).toBe("ready");
    expect(rt.status()).not.toBe("installing");
    await rt.rememberFromTurn({ userText: "hello", assistantText: "hi" });
    expect(sessionCreates).toBe(1);
    await rt.applySettings(settings);
    expect(rt.status()).toBe("ready");
    await rt.rememberFromTurn({ userText: "again" });
    expect(sessionCreates).toBe(1);
    expect(await rt.recallForTurn("theme")).toMatch(/ov-ctx/);
    const facts = await rt.listFacts();
    expect(facts[0]?.id).toBe("viking://f1");
    expect(await rt.pin(facts[0]!.id, true)).toBe(false);
  });

  it("skips OV re-probe when unchanged settings re-apply within the TTL", async () => {
    const profile = await mkdtemp(join(tmpdir(), "cm-ov-ttl-"));
    dirs.push(profile);
    let probes = 0;
    const ovFetch = async (url: string | URL) => {
      const u = String(url);
      if (u.endsWith("/ready") || u.endsWith("/health")) {
        probes++;
        return new Response(JSON.stringify({ ready: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response("{}", { status: 404 });
    };
    const settings = {
      enabled: true,
      backend: "openviking" as const,
      endpoint: "http://ov-ttl.test",
    };
    const rt = createContextMemoryRuntime({
      profileDir: profile,
      getSettings: () => settings,
      ovFetch: ovFetch as typeof fetch,
    });
    await rt.applySettings(settings);
    expect(rt.status()).toBe("ready");
    const afterFirst = probes;
    expect(afterFirst).toBeGreaterThan(0);

    // Unchanged re-applies within the TTL trust the cached status.
    await rt.applySettings(settings);
    await rt.applySettings(settings);
    expect(probes).toBe(afterFirst);
    expect(rt.status()).toBe("ready");

    // A settings change probes immediately.
    await rt.applySettings({ ...settings, namespace: "other" });
    expect(probes).toBeGreaterThan(afterFirst);
  });

  it("persists the seed marker before importing MEMORY.md facts", async () => {
    const profile = await mkdtemp(join(tmpdir(), "cm-rt-seedorder-"));
    dirs.push(profile);
    const mdPath = openClawMemoryMdPath(profile);
    await mkdir(join(profile, "openclaw-workspace"), { recursive: true });
    await writeFile(mdPath, "- Likes green tea\n- Lives in Berlin\n", "utf8");
    let factsAtPatch = -1;
    const rt = createContextMemoryRuntime({
      profileDir: profile,
      getSettings: () => ({ enabled: true, backend: "native" }),
      patchSettings: async () => {
        factsAtPatch = (await rt.listFacts()).length;
      },
    });
    await rt.applySettings({ enabled: true, backend: "native" });
    const seed = await rt.maybeSeedMemoryMd(mdPath);
    expect(seed.seeded).toBe(true);
    // Marker-first: at persist time no facts may be imported yet.
    expect(factsAtPatch).toBe(0);
    expect((await rt.listFacts()).length).toBe(2);
  });

  it("clears persisted lastError after a healthy native apply", async () => {
    const profile = await mkdtemp(join(tmpdir(), "cm-rt-errclear-"));
    dirs.push(profile);
    const patched: Array<Record<string, unknown>> = [];
    const rt = createContextMemoryRuntime({
      profileDir: profile,
      getSettings: () => ({ enabled: true, backend: "native", lastError: "stale old error" }),
      patchSettings: async (partial) => {
        patched.push({ ...partial });
      },
    });
    await rt.applySettings({ enabled: true, backend: "native", lastError: "stale old error" });
    expect(rt.status()).toBe("ready");
    expect(rt.snapshot().lastError).toBeUndefined();
    expect(patched.some((p) => "lastError" in p && p.lastError === undefined)).toBe(true);
  });

  it("gates recall while an OV probe is in flight", async () => {
    const profile = await mkdtemp(join(tmpdir(), "cm-rt-gate-"));
    dirs.push(profile);
    let probeStarted = false;
    let resolveProbe: ((r: Response) => void) | undefined;
    const ovFetch = async (url: string | URL) => {
      const u = String(url);
      if (u.endsWith("/ready") || u.endsWith("/health")) {
        probeStarted = true;
        return new Promise<Response>((resolve) => {
          resolveProbe = resolve;
        });
      }
      return new Response("{}", { status: 404 });
    };
    const rt = createContextMemoryRuntime({
      profileDir: profile,
      getSettings: () => ({ enabled: true, backend: "native" }),
      ovFetch: ovFetch as typeof fetch,
      ovManagedDriver: {
        ensureRunning: async () => {
          throw new Error("managed mode not used in this test");
        },
        stop: async () => {},
      },
    });
    await rt.applySettings({ enabled: true, backend: "native" });
    await rt.rememberFromTurn({ userText: "Remember that my name is Casey" });
    expect(await rt.recallForTurn("name")).toMatch(/Casey/i);

    const applyP = rt.applySettings({
      enabled: true,
      backend: "openviking",
      endpoint: "http://ov-gate.test",
    });
    for (let i = 0; i < 200 && !probeStarted; i++) {
      await new Promise((r) => setTimeout(r, 5));
    }
    expect(probeStarted).toBe(true);
    // Probe in flight — recall must soft-fail instead of hitting the
    // half-switched OV client.
    expect(await rt.recallForTurn("name")).toBe("");
    resolveProbe?.(
      new Response(JSON.stringify({ ready: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    await applyP;
    expect(rt.status()).toBe("ready");
  });

  it("shutdown stops the managed sidecar and drops handles", async () => {
    const profile = await mkdtemp(join(tmpdir(), "cm-rt-shutdown-"));
    dirs.push(profile);
    let stops = 0;
    const driver = {
      ensureRunning: async () => ({
        endpoint: "http://ov-managed.test",
        port: 1,
        backend: "venv" as const,
      }),
      stop: async () => {
        stops++;
      },
    };
    const ovFetch = async (url: string | URL) => {
      const u = String(url);
      if (u.endsWith("/ready") || u.endsWith("/health")) {
        return new Response(JSON.stringify({ ready: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
      return new Response("{}", { status: 404 });
    };
    const settings = { enabled: true, backend: "openviking" as const };
    const rt = createContextMemoryRuntime({
      profileDir: profile,
      getSettings: () => settings,
      ovFetch: ovFetch as typeof fetch,
      ovManagedDriver: driver,
    });
    await rt.applySettings(settings);
    for (let i = 0; i < 100 && rt.status() !== "ready"; i++) {
      await new Promise((r) => setTimeout(r, 10));
    }
    expect(rt.status()).toBe("ready");
    expect(stops).toBe(0);

    await rt.shutdown();
    expect(stops).toBeGreaterThan(0);
  });
});
