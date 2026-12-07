/**
 * useVoiceNoteRecorder — MIME selection, error mapping, transcription tests.
 *
 * @vitest-environment jsdom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import {
  useVoiceNoteRecorder,
  pickSupportedVoiceMimeType,
  type VoiceNoteCapture,
} from "../../src/hooks/useVoiceNoteRecorder.js";

// ------------------------------------------------------------------
// Browser API mocks
// ------------------------------------------------------------------

let trackStop: ReturnType<typeof vi.fn>;
let mockStream: MediaStream;
let getUserMedia: ReturnType<typeof vi.fn>;

class MockMediaRecorder {
  static instances: MockMediaRecorder[] = [];
  static isTypeSupported: (mimeType: string) => boolean = () => true;
  static throwOnConstruct = false;

  mimeType: string;
  state: "inactive" | "recording" = "inactive";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  start = vi.fn(() => {
    this.state = "recording";
  });

  constructor(
    public stream: MediaStream,
    public options?: { mimeType?: string },
  ) {
    if (MockMediaRecorder.throwOnConstruct) {
      throw new TypeError("mimeType is not supported");
    }
    this.mimeType = options?.mimeType ?? "";
    MockMediaRecorder.instances.push(this);
  }

  stop(): void {
    this.state = "inactive";
    // Real recorders flush the final chunk before onstop.
    this.ondataavailable?.({ data: new Blob(["abc"]) });
    this.onstop?.();
  }
}

class MockSpeechRecognition {
  static instances: MockSpeechRecognition[] = [];
  continuous = false;
  interimResults = false;
  lang = "";
  onresult: ((event: {
    resultIndex: number;
    results: Array<{ isFinal: boolean; 0?: { transcript: string } }>;
  }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn(() => {
    this.onend?.();
  });

  constructor() {
    MockSpeechRecognition.instances.push(this);
  }
}

beforeEach(() => {
  MockMediaRecorder.instances = [];
  MockMediaRecorder.isTypeSupported = () => true;
  MockMediaRecorder.throwOnConstruct = false;
  MockSpeechRecognition.instances = [];
  trackStop = vi.fn();
  mockStream = {
    getTracks: () => [{ stop: trackStop }],
  } as unknown as MediaStream;
  getUserMedia = vi.fn(async () => mockStream);
  Object.defineProperty(navigator, "mediaDevices", {
    value: { getUserMedia },
    configurable: true,
  });
  vi.stubGlobal("MediaRecorder", MockMediaRecorder);
  (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition =
    MockSpeechRecognition;
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition;
});

describe("pickSupportedVoiceMimeType", () => {
  it("prefers webm/opus when available", () => {
    MockMediaRecorder.isTypeSupported = () => true;
    expect(pickSupportedVoiceMimeType()).toBe("audio/webm;codecs=opus");
  });

  it("falls back to audio/mp4 on Safari-style support", () => {
    MockMediaRecorder.isTypeSupported = (t) => t === "audio/mp4";
    expect(pickSupportedVoiceMimeType()).toBe("audio/mp4");
  });

  it("returns undefined when nothing is supported (browser default)", () => {
    MockMediaRecorder.isTypeSupported = () => false;
    expect(pickSupportedVoiceMimeType()).toBeUndefined();
  });
});

describe("useVoiceNoteRecorder MIME + error mapping", () => {
  it("constructs the recorder with audio/mp4 when webm is unsupported", async () => {
    MockMediaRecorder.isTypeSupported = (t) => t === "audio/mp4";
    const { result } = renderHook(() => useVoiceNoteRecorder());

    await act(async () => {
      await result.current.start();
    });

    expect(result.current.phase).toBe("active");
    expect(MockMediaRecorder.instances[0]?.options?.mimeType).toBe("audio/mp4");
  });

  it("reports recordingUnsupported (not micDenied) when the recorder cannot be constructed", async () => {
    MockMediaRecorder.throwOnConstruct = true;
    const onError = vi.fn();
    const { result } = renderHook(() => useVoiceNoteRecorder({ onError }));

    await act(async () => {
      await result.current.start();
    });

    expect(onError).toHaveBeenCalledWith("recordingUnsupported");
    expect(result.current.phase).toBe("idle");
    // The mic stream must be released so the indicator does not stay on.
    expect(trackStop).toHaveBeenCalled();
  });

  it("reports micDenied when getUserMedia rejects", async () => {
    getUserMedia.mockRejectedValueOnce(new Error("NotAllowedError"));
    const onError = vi.fn();
    const { result } = renderHook(() => useVoiceNoteRecorder({ onError }));

    await act(async () => {
      await result.current.start();
    });

    expect(onError).toHaveBeenCalledWith("micDenied");
    expect(MockMediaRecorder.instances).toHaveLength(0);
  });
});

describe("useVoiceNoteRecorder transcription", () => {
  it("accumulates finalized segments across result events", async () => {
    const { result } = renderHook(() => useVoiceNoteRecorder());

    await act(async () => {
      await result.current.start();
    });
    const recognition = MockSpeechRecognition.instances[0]!;

    act(() => {
      recognition.onresult?.({
        resultIndex: 0,
        results: [
          { isFinal: true, 0: { transcript: "hello" } },
          { isFinal: false, 0: { transcript: "wor" } },
        ],
      });
    });
    act(() => {
      recognition.onresult?.({
        resultIndex: 1,
        results: [
          // Prior result is echoed unchanged; only index ≥ resultIndex is new.
          { isFinal: true, 0: { transcript: "hello" } },
          { isFinal: true, 0: { transcript: "world" } },
        ],
      });
    });

    let capture: VoiceNoteCapture | null = null;
    await act(async () => {
      capture = await result.current.finalizeCapture();
    });

    expect(capture).not.toBeNull();
    expect(capture!.transcription).toBe("hello world");
    expect(capture!.blob.size).toBeGreaterThan(0);
  });
});
