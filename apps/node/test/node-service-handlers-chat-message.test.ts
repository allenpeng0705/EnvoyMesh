import { beforeEach, describe, expect, it, vi } from "vitest";
import { createChatMessagePayload } from "@envoymesh/protocol";
import {
  handleChatMessageViaRuntime,
  type ChatMessageContext,
} from "../src/node-service-handlers-chat-message.js";
import { runInboundChatAssist } from "../src/inbound-chat-assist.js";

vi.mock("../src/chat-device-auth.js", () => ({
  verifyInboundChatDevice: vi.fn(async () => ({ ok: true })),
  formatChatSenderDisplayName: vi.fn(() => "Sender"),
}));

vi.mock("../src/inbound-chat-assist.js", () => ({
  runInboundChatAssist: vi.fn(async () => {}),
}));

const SELF_OWNER_ID = "envoy:owner:self";
const SENDER_OWNER_ID = "envoy:owner:sender";

function makeEnvelope(messageId: string, text = "hello"): any {
  return {
    version: "0.1",
    messageId,
    createdAt: new Date().toISOString(),
    senderPeerId: "12D3KooWPeer",
    senderPublicKey: "pem",
    senderRole: "human",
    recipientRole: "human",
    intent: "chat.message",
    payload: createChatMessagePayload({ senderOwnerId: SENDER_OWNER_ID, text }),
    signature: "sig",
  };
}

function makeCtx(overrides: Partial<ChatMessageContext> = {}): ChatMessageContext {
  return {
    getTaskStore: () => undefined,
    getChatDraftStore: () => undefined,
    getChatLogStore: () => undefined,
    getProfile: () => ({ owner: { ownerId: SELF_OWNER_ID } }),
    getHumanProfileStore: () => ({ loadHumanProfile: async () => undefined }),
    getTrustStore: () => ({ getTrustRecord: async () => undefined }),
    getPeerDirectoryStore: () => ({ ensurePeerFromInboundChat: async () => {} }),
    getStyleAdapter: () => undefined,
    getVaultDir: () => "/tmp",
    getConfigStore: () => ({ load: async () => ({}) }),
    getApprovalQueue: () => undefined,
    getAutoReplyLimitStore: () => undefined,
    getNodeConfig: async () => ({}),
    getMesh: () => ({ peerId: "12D3KooWSelf" }),
    persistChatMessage: vi.fn(),
    reconcileInboundDirectChatMessage: vi.fn(async (_sender: string, msg: any) => msg),
    emit: vi.fn(),
    sendAgentChat: vi.fn(),
    tagBondedContactReachability: vi.fn(),
    isOwnerOnline: async () => true,
    ...overrides,
  };
}

function makeParams(envelope: any, action = "allow") {
  return {
    envelope,
    remotePeerId: "12D3KooWPeer",
    remoteAddr: "",
    guardDecision: { action, envelope },
  };
}

async function flushMicrotasks(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("handleChatMessageViaRuntime replay dedup", () => {
  it("drops a messageId already present in the thread (cross-restart replay)", async () => {
    const envelope = makeEnvelope("msg-dup-1");
    const append = vi.fn(async () => {});
    const chatLogStore = {
      listThread: vi.fn(async () => [{ messageId: "msg-dup-1" }]),
      append,
    };
    const ctx = makeCtx({ getChatLogStore: () => chatLogStore });

    const result = await handleChatMessageViaRuntime(ctx, makeParams(envelope));

    expect(result).toBe(true);
    expect(append).not.toHaveBeenCalled();
    expect(ctx.reconcileInboundDirectChatMessage).not.toHaveBeenCalled();
    expect(ctx.emit).not.toHaveBeenCalled();
    expect(runInboundChatAssist).not.toHaveBeenCalled();
  });

  it("persists, reconciles, and emits when the messageId is new", async () => {
    const envelope = makeEnvelope("msg-new-1");
    const append = vi.fn(async () => {});
    const chatLogStore = {
      listThread: vi.fn(async () => [{ messageId: "msg-older" }]),
      append,
    };
    const ctx = makeCtx({ getChatLogStore: () => chatLogStore });

    const result = await handleChatMessageViaRuntime(ctx, makeParams(envelope));

    expect(result).toBe(true);
    expect(append).toHaveBeenCalledTimes(1);
    expect(append).toHaveBeenCalledWith(
      SENDER_OWNER_ID,
      expect.objectContaining({ messageId: "msg-new-1" }),
    );
    expect(ctx.reconcileInboundDirectChatMessage).toHaveBeenCalledTimes(1);
    expect(ctx.emit).toHaveBeenCalledWith("chat:message", expect.anything());
  });
});

describe("handleChatMessageViaRuntime background rejection handling", () => {
  it("logs reachability-tagging rejections instead of leaking them", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const envelope = makeEnvelope("msg-tag-1");
    const ctx = makeCtx({
      getTrustStore: () => ({
        getTrustRecord: async () => ({ level: "direct", displayName: "Sender" }),
      }),
      tagBondedContactReachability: vi.fn(async () => {
        throw new Error("dial boom");
      }),
    });

    const result = await handleChatMessageViaRuntime(ctx, makeParams(envelope));
    await flushMicrotasks();

    expect(result).toBe(true);
    expect(warn).toHaveBeenCalledWith(
      "[chat.message] reachability tagging failed:",
      expect.any(Error),
    );
    warn.mockRestore();
  });

  it("logs inbound-assist chain rejections instead of leaking them", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const envelope = makeEnvelope("msg-assist-1");
    const ctx = makeCtx({
      getTaskStore: () => ({}),
      getChatDraftStore: () => ({}),
      getConfigStore: () => ({
        load: async () => {
          throw new Error("config boom");
        },
      }),
    });

    const result = await handleChatMessageViaRuntime(ctx, makeParams(envelope));
    await flushMicrotasks();

    expect(result).toBe(true);
    expect(warn).toHaveBeenCalledWith("[chat.message] inbound assist failed:", expect.any(Error));
    warn.mockRestore();
  });
});
