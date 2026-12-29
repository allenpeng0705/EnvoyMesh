import { describe, expect, it, vi } from "vitest"
import {
  CODING_GATED_RPC,
  isOwnerOnlyRpcMethod,
  routeRpcMethod,
} from "../src/json-rpc-router.js"
import { requireOwnerProfile, runWithRpcCaller } from "../src/rpc-caller-context.js"
import type { NodeService } from "@envoymesh/api"

describe("isOwnerOnlyRpcMethod", () => {
  it("gates vault / library surfaces for family sessions", () => {
    for (const method of [
      "libraryRead",
      "openLibraryItem",
      "readLocalFileContent",
      "pinLibraryItemExternal",
      "discoverPublishedLibrary",
    ]) {
      expect(isOwnerOnlyRpcMethod(method), method).toBe(true)
    }
  })

  it("EM-P: profile-aware vault RPCs are not router-owner-only (scoped server-side)", () => {
    for (const method of [
      "createNote",
      "importToLibrary",
      "deleteVaultItem",
      "listAllLocalFiles",
      "listLibraryItems",
      "readLibraryItemContent",
    ]) {
      expect(isOwnerOnlyRpcMethod(method), method).toBe(false)
    }
  })

  it("EM-P: gates owner-vault / mesh RPCs (knowledgeQuery, mesh attachments/shares) for family", () => {
    for (const method of [
      "knowledgeQuery",
      "sendChatAttachment",
      "shareFile",
      "uploadEnvoyAttachment",
    ]) {
      expect(isOwnerOnlyRpcMethod(method), method).toBe(true)
    }
  })

  it("gates agent controls for family sessions", () => {
    for (const method of [
      "runDocumentAgentTurn",
      "updateAgentIdentity",
      "installOpenClawPlugin",
      "installOpenClawExtensionPlugin",
      "enableOpenClawExtensionPlugin",
    ]) {
      expect(isOwnerOnlyRpcMethod(method), method).toBe(true)
    }
  })

  it("gates all terminal* methods via prefix", () => {
    expect(isOwnerOnlyRpcMethod("terminalAttach")).toBe(true)
    expect(isOwnerOnlyRpcMethod("terminalRunFromNaturalLanguage")).toBe(true)
    expect(isOwnerOnlyRpcMethod("terminalGetAssistState")).toBe(true)
    expect(isOwnerOnlyRpcMethod("listTerminalSessions")).toBe(true)
  })

  it("gates home folder browse + Ext Agent project path for family", () => {
    for (const method of [
      "discoverObsidianVaults",
      "openDesktopApp",
      "getExtAgentProjectPath",
      "setExtAgentProjectPath",
      "previewHomeFsFile",
      "runMmxMediaCommand",
      "revealHomeFsPath",
      "uploadEnvoyAttachment",
      "buildAgentAttachmentContext",
    ]) {
      expect(isOwnerOnlyRpcMethod(method), method).toBe(true)
    }
  })

  it("does not owner-gate coding project-folder browse (codingEnabled gate)", () => {
    expect(isOwnerOnlyRpcMethod("getHomeFsInfo")).toBe(false)
    expect(isOwnerOnlyRpcMethod("listHomeFsEntries")).toBe(false)
    expect(isOwnerOnlyRpcMethod("closeTerminalSession")).toBe(false)
  })

  it("gates chat draft RPCs for family (Agent Mode / Assist drafts)", () => {
    expect(isOwnerOnlyRpcMethod("getChatDrafts")).toBe(true)
    expect(isOwnerOnlyRpcMethod("deleteChatDraft")).toBe(true)
  })

  it("gates Phase 57 KB mutation / reindex RPCs for family", () => {
    for (const method of [
      "reindexRagKnowledge",
      "testRagEmbedding",
      "testChatModel",
      "saveExternalMcpSearchAsNote",
      "listExternalMcpKnowledge",
      "importLinkedObsidianNotes",
      "importExternalMcpKnowledge",
      "exportNotesToLinkedObsidian",
      "exportNotesToMcp",
      "convertLibraryItemToMarkdown",
    ]) {
      expect(isOwnerOnlyRpcMethod(method), method).toBe(true)
    }
  })

  it("gates askHomeModel for family (EM-3 owner-only v1)", () => {
    expect(isOwnerOnlyRpcMethod("askHomeModel")).toBe(true)
  })

  it("does not owner-gate getHomeModelStatus (EM-4 read-only status)", () => {
    expect(isOwnerOnlyRpcMethod("getHomeModelStatus")).toBe(false)
  })

  it("does not owner-gate Envoy Harness / Pi RPCs (codingEnabled gate)", () => {
    for (const method of [
      "getEnvoyHarnessStatus",
      "askEnvoyHarness",
      "getEnvoyHarnessChatHistory",
      "listEnvoyHarnessChats",
      "createEnvoyHarnessChat",
      "openEnvoyHarnessChat",
      "removeEnvoyHarnessChat",
      "resetEnvoyHarnessChat",
      "resumeEnvoyHarnessSession",
      "setEnvoyHarnessAutoRunPolicy",
      "setEnvoyHarnessDecision",
      "listEnvoyHarnessPeers",
      "setEnvoyHarnessProjectPath",
      "setEnvoyHarnessCollaborationMode",
      "invokeEnvoyHarnessEhui",
      "ensureEnvoyTerminalSession",
      "ensurePiTerminalSession",
      "startEnvoyHarnessTurn",
      "cancelEnvoyHarnessTurn",
      "ehRespondToPermission",
      "ehRespondToUserQuestion",
      "codingRespondToPermission",
    ]) {
      expect(isOwnerOnlyRpcMethod(method), method).toBe(false)
    }
  })

  it("routes a coding tool-permission answer to the coding bridge, not the EH one", async () => {
    // The two bridges are keyed by requestId and addressed by different RPCs; sending a Coding
    // prompt's id to the EH bridge would report `delivered:false` and leave the agent waiting.
    const ns = {
      mayCallerUseCoding: vi.fn().mockResolvedValue(true),
      codingRespondToPermission: vi
        .fn()
        .mockResolvedValue({ requestId: "req-1", delivered: true }),
      ehRespondToPermission: vi.fn(),
    } as unknown as NodeService

    const result = await routeRpcMethod(ns, "codingRespondToPermission", {
      requestId: "req-1",
      allowed: true,
    })

    expect(ns.codingRespondToPermission).toHaveBeenCalledWith({
      requestId: "req-1",
      allowed: true,
    })
    expect(ns.ehRespondToPermission).not.toHaveBeenCalled()
    expect(result).toEqual({ requestId: "req-1", delivered: true })
  })

  it("every CODING_GATED_RPC method is not owner-only (codingEnabled gate)", () => {
    for (const method of CODING_GATED_RPC) {
      expect(isOwnerOnlyRpcMethod(method), method).toBe(false)
    }
  })

  it("CODING_GATED_RPC denies when mayCallerUseCoding is false", async () => {
    const ns = {
      mayCallerUseCoding: vi.fn().mockResolvedValue(false),
      createEnvoyHarnessChat: vi.fn(),
      setEnvoyHarnessAutoRunPolicy: vi.fn(),
      ensurePiTerminalSession: vi.fn(),
    } as unknown as NodeService

    await expect(
      routeRpcMethod(ns, "createEnvoyHarnessChat", { cwd: "/tmp" }),
    ).rejects.toThrow(/Coding assistants are disabled/)
    await expect(
      routeRpcMethod(ns, "setEnvoyHarnessAutoRunPolicy", { policy: "ask" }),
    ).rejects.toThrow(/Coding assistants are disabled/)
    await expect(
      routeRpcMethod(ns, "ensurePiTerminalSession", {}),
    ).rejects.toThrow(/Coding assistants are disabled/)

    expect(ns.createEnvoyHarnessChat).not.toHaveBeenCalled()
    expect(ns.setEnvoyHarnessAutoRunPolicy).not.toHaveBeenCalled()
    expect(ns.ensurePiTerminalSession).not.toHaveBeenCalled()
  })

  it("listEnvoyHarnessChats soft-denies (returns []) when coding denied", async () => {
    // Soft-deny: not in CODING_GATED_RPC — router still invokes the method;
    // node-service-impl returns [] when _callerMayUseCoding() is false.
    const ns = {
      mayCallerUseCoding: vi.fn().mockResolvedValue(false),
      listEnvoyHarnessChats: vi.fn().mockResolvedValue([]),
    } as unknown as NodeService

    const result = await routeRpcMethod(ns, "listEnvoyHarnessChats", {})
    expect(result).toEqual([])
    expect(ns.listEnvoyHarnessChats).toHaveBeenCalled()
    expect(ns.mayCallerUseCoding).not.toHaveBeenCalled()
  })

  it("allows family chat RPCs", () => {
    expect(isOwnerOnlyRpcMethod("sendFamilyMessage")).toBe(false)
    expect(isOwnerOnlyRpcMethod("listFamilyRooms")).toBe(false)
    expect(isOwnerOnlyRpcMethod("createFamilyRoom")).toBe(false)
    expect(isOwnerOnlyRpcMethod("getNodeConfig")).toBe(false)
    expect(isOwnerOnlyRpcMethod("previewFamilyInvite")).toBe(false)
    expect(isOwnerOnlyRpcMethod("pairThinClient")).toBe(false)
  })

  it("rejects owner-only methods for family callers", async () => {
    await expect(
      runWithRpcCaller(
        {
          ownerId: "envoy:owner:x",
          profileId: "mom",
          isOwnerProfile: false,
          source: "session",
        },
        async () => {
          if (isOwnerOnlyRpcMethod("libraryRead")) {
            requireOwnerProfile("call libraryRead")
          }
        },
      ),
    ).rejects.toThrow(/Only the node owner/)
  })

  it("gates createCompanyInvite as owner-only (Agent Network invite)", () => {
    expect(isOwnerOnlyRpcMethod("createCompanyInvite")).toBe(true)
  })

  it("denies createCompanyInvite for family thin-client sessions", async () => {
    const createCompanyInvite = vi.fn().mockResolvedValue({ inviteUrl: "envoy://x" })
    const ns = { createCompanyInvite } as unknown as NodeService

    await expect(
      runWithRpcCaller(
        {
          ownerId: "envoy:owner:x",
          profileId: "mom",
          isOwnerProfile: false,
          source: "session",
        },
        () => routeRpcMethod(ns, "createCompanyInvite", { kind: "company" }),
      ),
    ).rejects.toThrow(/Only the node owner/)

    expect(createCompanyInvite).not.toHaveBeenCalled()
  })

  it("allows createCompanyInvite for the owner profile", async () => {
    const createCompanyInvite = vi.fn().mockResolvedValue({
      inviteId: "inv-1",
      inviteUrl: "envoy://invite/inv-1",
    })
    const ns = { createCompanyInvite } as unknown as NodeService

    const result = await runWithRpcCaller(
      {
        ownerId: "envoy:owner:x",
        profileId: "owner",
        isOwnerProfile: true,
        source: "session",
      },
      () => routeRpcMethod(ns, "createCompanyInvite", { kind: "company" }),
    )

    expect(createCompanyInvite).toHaveBeenCalled()
    expect(result).toEqual(
      expect.objectContaining({ inviteId: "inv-1" }),
    )
  })
})

describe("EM-P follow-up owner surfaces", () => {
  it("gates publish/export/room-attachment documentId surfaces as owner-only", () => {
    expect(isOwnerOnlyRpcMethod("setLibraryItemPublished")).toBe(true)
    expect(isOwnerOnlyRpcMethod("exportLibraryItemToIpfs")).toBe(true)
    expect(isOwnerOnlyRpcMethod("verifyLibraryItemIpfsGateway")).toBe(true)
    expect(isOwnerOnlyRpcMethod("sendChatRoomAttachment")).toBe(true)
  })
})
