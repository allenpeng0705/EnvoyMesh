/**
 * ContactChatPanel — voice-note send failure keeps the capture so the user
 * can retry without re-recording (V3).
 *
 * The panel is a ~1600-line view with a wide context surface, so every hook
 * and non-trivial child is module-mocked; the test drives the real panel
 * code through the (mocked) VoiceNoteRecorderBar send button.
 *
 * @vitest-environment jsdom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import { ContactChatPanel } from "../../src/components/views/ContactChatPanel.js";
import { partialNodeService } from "../helpers/node-service-mock.js";

const CONTACT = "envoy:owner:bob";

const voiceCapture = {
  blob: new Blob(["audio-bytes"], { type: "audio/webm" }),
  mimeType: "audio/webm",
  transcription: "hello there",
};

function createMockNodeService() {
  return partialNodeService({
    on: vi.fn(() => () => {}),
    requestPeerProfile: vi.fn(async () => ({ ok: true })),
    getExtAgentCommandCatalog: vi.fn(async () => ({
      agentId: "pi",
      agentName: "Pi",
      catalogVersion: "1",
      fetchedAt: "2026-12-07T00:00:00.000Z",
      commands: [],
      models: [],
    })),
    getExtAgentProjectPath: vi.fn(async () => ({ agentId: "pi", usesProjectPath: false })),
    sendChatAttachment: vi.fn(async () => ({
      attachmentId: "att-1",
      vaultRelativePath: "shared/voice-note.webm",
      shareRequestMessageId: "m-share-1",
      messageId: "m-voice-1",
    })),
  });
}

function createMockRecorder() {
  return {
    phase: "active",
    isCapturing: true,
    recordingSeconds: 3,
    maxSeconds: 120,
    start: vi.fn(),
    cancel: vi.fn(),
    setSending: vi.fn(),
    setIdle: vi.fn(),
    finalizeCapture: vi.fn(async () => voiceCapture),
  };
}

let mockNodeService = createMockNodeService();
let mockRecorder = createMockRecorder();

vi.mock("../../src/context/I18nContext.js", () => ({
  useT: () => (key: string, fallback?: string) => fallback ?? key,
}));

vi.mock("../../src/context/NodeStateContext.js", () => ({
  useNodeState: () => ({
    bonds: [],
    nodeConfig: null,
    bridgeStatus: null,
    contactAiModes: {},
    setContactAiModes: () => {},
    connectionStatus: { online: true },
    refreshNodeConfig: async () => {},
    humanProfile: null,
    peerId: "peer_self",
  }),
}));

vi.mock("../../src/hooks/useNodeService.js", () => ({
  useNodeService: () => mockNodeService,
  useChatMessages: () => ({
    messages: [],
    isOutgoing: () => false,
    removeMessage: () => {},
    clearThread: async () => {},
  }),
  useTransportWsOpen: () => true,
}));

vi.mock("../../src/hooks/useToast.js", () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock("../../src/context/CallSessionContext.js", () => ({
  useCallSessionContext: () => ({ startCall: vi.fn(), callingState: null, activeCall: null }),
}));

vi.mock("../../src/hooks/useChatDrafts.js", () => ({
  useChatDrafts: () => ({ latestDraft: null, dismissDraft: () => {} }),
}));

vi.mock("../../src/hooks/usePeerReachability.js", () => ({
  usePeerReachability: () => ({ info: null, checking: false }),
  peerReachabilityLabel: () => "",
}));

vi.mock("../../src/hooks/useChatStickToBottom.js", () => ({
  useChatStickToBottom: () => ({
    containerRef: { current: null },
    onScroll: () => {},
    pinToBottom: () => {},
  }),
}));

vi.mock("../../src/hooks/useAgentDraftAttachments.js", () => ({
  useAgentDraftAttachments: () => ({
    busy: false,
    attachments: [],
    fileInputRef: { current: null },
    handleFileInputChange: () => {},
    openPicker: () => {},
    remove: () => {},
    clear: () => {},
  }),
}));

vi.mock("../../src/hooks/useVoiceNoteRecorder.js", () => ({
  useVoiceNoteRecorder: () => mockRecorder,
}));

vi.mock("../../src/lib/contact-compose-draft-crdt.js", () => ({
  createContactComposeDraftCrdt: () => ({
    syncScope: "test-scope",
    getPlainText: () => "",
    setPlainText: () => {},
    applyRemoteUpdate: () => {},
    text: { observe: () => {}, unobserve: () => {} },
    destroy: () => {},
  }),
}));

// Presentational children with their own dependency surface — not under test.
vi.mock("../../src/components/PeerProfileAvatar.js", () => ({ PeerProfileAvatar: () => null }));
vi.mock("../../src/components/ContactWebContentShortcuts.js", () => ({
  ContactWebContentShortcuts: () => null,
}));
vi.mock("../../src/components/views/ExtAgentOfflineBanner.js", () => ({
  ExtAgentOfflineBanner: () => null,
}));
vi.mock("../../src/components/ChatComposer.js", () => ({ ChatComposer: () => null }));
vi.mock("../../src/components/VoiceNoteRecorderBar.js", () => ({
  VoiceNoteRecorderBar: (props: { onSend: () => void }) => (
    <button data-testid="voice-note-send" onClick={props.onSend}>
      send voice
    </button>
  ),
}));

function renderPanel() {
  return render(
    <ContactChatPanel selectedContact={CONTACT} onSelectContact={() => {}} />,
  );
}

describe("ContactChatPanel voice-note retry", () => {
  beforeEach(() => {
    mockNodeService = createMockNodeService();
    mockRecorder = createMockRecorder();
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("keeps the capture on send failure and re-sends it on retry", async () => {
    mockNodeService.sendChatAttachment = vi
      .fn()
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce({
        messageId: "m-voice-2",
        deliveryReceipt: "sent" as const,
        deliveredAt: undefined,
      });
    renderPanel();

    fireEvent.click(await screen.findByTestId("voice-note-send"));

    // Failure: error overlay shows the reason and offers the retry.
    expect(await screen.findByText("boom")).toBeTruthy();
    const retryButton = await screen.findByRole("button", { name: "Retry voice note" });
    expect(mockNodeService.sendChatAttachment).toHaveBeenCalledTimes(1);
    expect(mockNodeService.sendChatAttachment).toHaveBeenCalledWith({
      targetOwnerId: CONTACT,
      filename: "voice-note.webm",
      contentBase64: expect.any(String),
      mimeType: "audio/webm",
      chatText: "hello there",
    });

    fireEvent.click(retryButton);

    // Retry sends the same capture payload, then clears the error + button.
    await waitFor(() => {
      expect(mockNodeService.sendChatAttachment).toHaveBeenCalledTimes(2);
    });
    expect(mockNodeService.sendChatAttachment).toHaveBeenLastCalledWith({
      targetOwnerId: CONTACT,
      filename: "voice-note.webm",
      contentBase64: expect.any(String),
      mimeType: "audio/webm",
      chatText: "hello there",
    });
    await waitFor(() => {
      expect(screen.queryByText("boom")).toBeNull();
      expect(screen.queryByRole("button", { name: "Retry voice note" })).toBeNull();
    });
  });

  it("keeps the capture when the retry also fails", async () => {
    mockNodeService.sendChatAttachment = vi
      .fn()
      .mockRejectedValueOnce(new Error("boom"))
      .mockRejectedValueOnce(new Error("still down"));
    renderPanel();

    fireEvent.click(await screen.findByTestId("voice-note-send"));
    const retryButton = await screen.findByRole("button", { name: "Retry voice note" });

    fireEvent.click(retryButton);

    expect(await screen.findByText("still down")).toBeTruthy();
    // The capture is kept — the retry affordance survives a second failure.
    expect(screen.queryByRole("button", { name: "Retry voice note" })).toBeTruthy();
    expect(mockNodeService.sendChatAttachment).toHaveBeenCalledTimes(2);
  });
});
