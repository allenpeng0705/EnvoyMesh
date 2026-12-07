/**
 * useCallSession — media-plane wiring tests (Phase 42).
 *
 * @vitest-environment jsdom
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useCallSession } from "../../src/hooks/useCallSession.js";
import type { CallEvent } from "@envoymesh/api";
import { partialNodeService } from "../helpers/node-service-mock.js";

function createMockNodeService() {
  let callHandler: ((event: CallEvent) => void) | null = null;

  const service = partialNodeService({
    getActiveCall: () => null,
    onCallEvent(handler: (event: CallEvent) => void) {
      callHandler = handler;
      return () => {
        callHandler = null;
      };
    },
    sendCallInvite: vi.fn(async () => "call-123"),
    sendCallReinvite: vi.fn(async () => true),
    acceptCallInvite: vi.fn(async () => true),
    declineCallInvite: vi.fn(async () => true),
    endCall: vi.fn(async () => true),
    setCallMuted: vi.fn(async () => true),
    sendIceCandidate: vi.fn(async () => true),
    warmContactConnection: vi.fn(async () => ({ connected: true, direct: true })),
  });

  return {
    ...service,
    // Kept outside the wrapper: the hook only reads `iceServers`, and the real
    // `NodeConfig` has a dozen required fields the test never asserts on.
    getNodeConfig: vi.fn(async () => ({ iceServers: [] })),
    emitCallEvent(event: CallEvent) {
      callHandler?.(event);
    },
  };
}

vi.mock("../../src/hooks/useNodeService.js", () => ({
  useNodeService: () => mockNodeService,
}));

vi.mock("../../src/hooks/useToast.js", () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock("../../src/context/I18nContext.js", () => ({
  useT: () => (key: string) => key,
}));

let mockNodeService = createMockNodeService();

let latestOnPath1Timeout: (() => void) | undefined;
let latestOnIceCandidate: ((candidate: {
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
  usernameFragment?: string | null;
}) => void) | undefined;

vi.mock("../../src/lib/webrtc-call-transport.js", () => ({
  createWebRtcCallTransport: (opts: { onPath1Timeout?: () => void; onIceCandidate?: typeof latestOnIceCandidate }) => {
    latestOnPath1Timeout = opts.onPath1Timeout;
    latestOnIceCandidate = opts.onIceCandidate;
    let micAvailable = true;
    return {
      startOffer: vi.fn(async () => {
        micAvailable = mockMicAvailableOnOffer;
        opts.onIceCandidate?.({
          candidate: "candidate:1 1 udp 2130706431 192.168.1.1 54321 typ host",
          sdpMid: "0",
          sdpMLineIndex: 0,
          usernameFragment: null,
        });
        return "local-offer";
      }),
      startAnswer: vi.fn(async () => "local-answer"),
      applyRemoteAnswer: vi.fn(async () => undefined),
      addIceCandidate: vi.fn(async () => undefined),
      setMute: vi.fn(),
      isMicAvailable: vi.fn(() => micAvailable),
      isCameraAvailable: vi.fn(() => true),
      getLocalStream: vi.fn(() => null),
      close: vi.fn(),
    };
  },
}));

let mockMicAvailableOnOffer = true;

describe("useCallSession media plane", () => {
  beforeEach(() => {
    mockNodeService = createMockNodeService();
    latestOnPath1Timeout = undefined;
    latestOnIceCandidate = undefined;
    mockMicAvailableOnOffer = true;
    vi.clearAllMocks();
  });

  it("subscribes to individual call:* events and sets activeCall on call:answered", () => {
    const { result } = renderHook(() => useCallSession());

    act(() => {
      mockNodeService.emitCallEvent({
        type: "call:answered",
        callId: "call-123",
        sdpAnswer: "remote-answer",
      });
    });

    expect(result.current.activeCall).toMatchObject({
      callId: "call-123",
      status: "active",
    });
    expect(result.current.connectionState).toBe("connecting");
  });

  it("forwards trickle ICE via sendIceCandidate during outbound call", async () => {
    const { result } = renderHook(() => useCallSession());

    await act(async () => {
      await result.current.startCall("envoy:owner:bob");
    });

    expect(mockNodeService.sendCallInvite).toHaveBeenCalledWith(
      "envoy:owner:bob",
      "local-offer",
      undefined,
      "audio",
    );
    expect(mockNodeService.sendIceCandidate).toHaveBeenCalledWith(
      "call-123",
      expect.objectContaining({
        candidate: expect.stringContaining("typ host"),
      }),
    );
  });

  it("uses STUN defaults for outbound offer when node config has no iceServers", async () => {
    mockNodeService.getNodeConfig = vi.fn(async () => ({ iceServers: [] }));
    const { result } = renderHook(() => useCallSession());

    await act(async () => {
      await result.current.startCall("envoy:owner:bob");
    });

    expect(mockNodeService.sendCallInvite).toHaveBeenCalledWith(
      "envoy:owner:bob",
      "local-offer",
      undefined,
      "audio",
    );
  });

  it("still places outbound call when microphone is unavailable (listen-only)", async () => {
    mockMicAvailableOnOffer = false;
    const { result } = renderHook(() => useCallSession());

    await act(async () => {
      await result.current.startCall("envoy:owner:bob");
    });

    expect(mockNodeService.sendCallInvite).toHaveBeenCalledWith(
      "envoy:owner:bob",
      "local-offer",
      undefined,
      "audio",
    );
    expect(result.current.callingState).toBe("call-123");
    expect(result.current.micAvailable).toBe(false);
  });

  it("passes video callType when starting a video call", async () => {
    const { result } = renderHook(() => useCallSession());

    await act(async () => {
      await result.current.startCall("envoy:owner:bob", "Bob", "video");
    });

    expect(mockNodeService.sendCallInvite).toHaveBeenCalledWith(
      "envoy:owner:bob",
      "local-offer",
      undefined,
      "video",
    );
  });

  it("stores callType on incoming call event", () => {
    const { result } = renderHook(() => useCallSession());

    act(() => {
      mockNodeService.emitCallEvent({
        type: "call:incoming",
        callId: "call-vid",
        peerOwnerId: "envoy:owner:alice",
        peerDisplayName: "Alice",
        callType: "video",
        sdpOffer: "video-offer",
      });
    });

    expect(result.current.incomingCall).toMatchObject({
      callId: "call-vid",
      callType: "video",
    });
  });

  it("sends call.reinvite on Path 1 timeout during outbound call", async () => {
    const { result } = renderHook(() => useCallSession());

    await act(async () => {
      await result.current.startCall("envoy:owner:bob");
    });

    await act(async () => {
      latestOnPath1Timeout?.();
    });

    expect(mockNodeService.sendCallReinvite).toHaveBeenCalledWith(
      "call-123",
      "local-offer",
      expect.arrayContaining([expect.objectContaining({ urls: expect.stringContaining("stun:") })]),
      "path1_timeout",
    );
  });

  it("handles call:reinvite while active and re-accepts with Path 2", async () => {
    const { result } = renderHook(() => useCallSession());

    act(() => {
      mockNodeService.emitCallEvent({
        type: "call:incoming",
        callId: "call-123",
        peerOwnerId: "envoy:owner:alice",
        peerDisplayName: "Alice",
        callType: "audio",
        sdpOffer: "path1-offer",
        iceServers: [],
      });
    });

    await act(async () => {
      await result.current.acceptCall();
    });

    act(() => {
      mockNodeService.emitCallEvent({
        type: "call:reinvite",
        callId: "call-123",
        peerOwnerId: "envoy:owner:alice",
        sdpOffer: "path2-offer",
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
        reason: "path1_timeout",
        transportPath: "path2",
      });
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(mockNodeService.acceptCallInvite).toHaveBeenCalledTimes(2);
  });

  it("clears state on call:ended", () => {
    const { result } = renderHook(() => useCallSession());

    act(() => {
      mockNodeService.emitCallEvent({
        type: "call:answered",
        callId: "call-123",
      });
    });
    act(() => {
      mockNodeService.emitCallEvent({
        type: "call:ended",
        callId: "call-123",
        reason: "normal",
      });
    });

    expect(result.current.activeCall).toBeNull();
    expect(result.current.connectionState).toBe("disconnected");
  });

  it("ends the session when the user cancels while the invite RPC is in flight", async () => {
    let resolveInvite: (callId: string) => void = () => {};
    mockNodeService.sendCallInvite = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveInvite = resolve;
        }),
    );
    const { result } = renderHook(() => useCallSession());

    // Start the call — the invite stays in flight.
    let startPromise!: Promise<void>;
    act(() => {
      startPromise = result.current.startCall("envoy:owner:bob", "Bob");
    });
    expect(result.current.callingState).toBe("connecting");

    // User cancels before the invite resolves.
    act(() => {
      result.current.cancelCall();
    });
    expect(result.current.callingState).toBeNull();

    // Let startCall's continuation run until it is suspended inside
    // sendCallInvite — only then is the deferred resolve captured.
    await act(async () => {
      await vi.waitFor(() => {
        expect(mockNodeService.sendCallInvite).toHaveBeenCalled();
      });
    });

    // Invite resolves late: the session it created must be ended immediately,
    // otherwise a later call.accept would ghost-open media.
    await act(async () => {
      resolveInvite("call-123");
      await startPromise;
    });

    expect(mockNodeService.endCall).toHaveBeenCalledWith("call-123");
    expect(result.current.callingState).toBeNull();
    expect(result.current.activeCall).toBeNull();
    // The late resolve must not re-arm the call refs — a stray ICE candidate
    // for the cancelled call must not be forwarded.
    expect(mockNodeService.sendIceCandidate).not.toHaveBeenCalled();
  });

  it("proceeds normally when the invite resolves without a cancel", async () => {
    const { result } = renderHook(() => useCallSession());

    await act(async () => {
      await result.current.startCall("envoy:owner:bob", "Bob");
    });

    expect(result.current.callingState).toBe("call-123");
    // endCall only fires from explicit user action, not from the guard.
    expect(mockNodeService.endCall).not.toHaveBeenCalled();
  });

  it("ends a stale invite when a newer call started before the old invite resolved", async () => {
    // Resolvers in call order: index 0 is Amy's invite, index 1 is Bob's.
    const inviteResolvers: Array<(callId: string) => void> = [];
    mockNodeService.sendCallInvite = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          inviteResolvers.push(resolve);
        }),
    );
    const { result } = renderHook(() => useCallSession());

    // Call A — its invite stays in flight.
    let startA!: Promise<void>;
    act(() => {
      startA = result.current.startCall("envoy:owner:amy", "Amy");
    });
    await act(async () => {
      await vi.waitFor(() => {
        expect(mockNodeService.sendCallInvite).toHaveBeenCalledWith(
          "envoy:owner:amy",
          "local-offer",
          undefined,
          "audio",
        );
      });
    });

    // User cancels A and immediately dials B — B's invite also stays in flight.
    act(() => {
      result.current.cancelCall();
    });
    let startB!: Promise<void>;
    act(() => {
      startB = result.current.startCall("envoy:owner:bob", "Bob");
    });
    await act(async () => {
      await vi.waitFor(() => {
        expect(mockNodeService.sendCallInvite).toHaveBeenCalledWith(
          "envoy:owner:bob",
          "local-offer",
          undefined,
          "audio",
        );
      });
    });

    // A's invite resolves late: it is stale (a newer startCall already ran),
    // so it must be ended and must never become the visible call.
    await act(async () => {
      inviteResolvers[0]?.("call-a");
      await startA;
    });
    expect(mockNodeService.endCall).toHaveBeenCalledWith("call-a");
    expect(result.current.callingState).toBe("connecting");

    // B's invite resolves: it is the current call and proceeds normally.
    await act(async () => {
      inviteResolvers[1]?.("call-b");
      await startB;
    });
    expect(result.current.callingState).toBe("call-b");
    expect(mockNodeService.endCall).not.toHaveBeenCalledWith("call-b");
  });
});
