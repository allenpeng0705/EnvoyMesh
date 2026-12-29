import type {
  NodeService,
  RpcMethods,
  SendChatParams,
  HomeClawCoreProxyParams,
  ListLibraryItemsParams,
  DiscoverPublishedLibraryParams,
  LibraryReadParams,
  PublishWebContentParams,
  DeleteWebContentParams,
  ChainPlanParams,
  ChainLaunchParams,
  ChainGetStateParams,
  ChainListActiveParams,
  ChainCancelParams,
  ChainListReportsParams,
  ChainGetReportParams,
  ChainPinReportParams,
  ChainDeleteReportParams,
  ChainSetBidStrategyParams,
  ChainGetBidStrategyParams,
  ChainEvaluateBidsParams,
  ChainCounterBidParams,
  ChainRebalanceParams,
  ChainGetDefaultsParams,
  ChainSetDefaultsParams,
  ChainPreviewGoalParams,
  ChainStartFromGoalParams,
  EnsureFleetWorkersParams,
  ChainExportCostsParams,
  ChainListRecipesParams,
  ChainSaveRecipeParams,
  ChainDeleteRecipeParams,
  ChainProbeReachabilityParams,
} from "@envoymesh/api";
import { getRpcCaller, requireOwnerProfile } from "./rpc-caller-context.js";
import { isProductScope, productFromScope } from "@envoymesh/node-core";
import { parseWebSearchOptions } from "./web-search/settings.js";
import { parseEhuiInvokeRequest } from "./agent-runtime-envoy/ehui-invoke.js";

/**
 * Phase 51 — RPCs restricted to the owner family profile.
 * Exact names for mesh / admin surfaces; prefixes cover terminal* / vault leaks.
 */
const OWNER_ONLY_RPC_METHODS = new Set<string>([
  "listPendingApprovals",
  "approvePendingApproval",
  "rejectPendingApproval",
  "runDocumentAgentTurn",
  "updateAgentIdentity",
  "installOpenClawPlugin",
  "uninstallOpenClawPlugin",
  "enableOpenClawExtensionPlugin",
  "disableOpenClawExtensionPlugin",
  "installOpenClawExtensionPlugin",
  "uninstallOpenClawExtensionPlugin",
  "updateOpenClawExtensionPlugin",
  "updateNodeConfig",
  "getHomeBackupStatus",
  "createHomeBackup",
  "restoreHomeBackup",
  "sendHello",
  "acceptHello",
  "declineHello",
  "blockPeer",
  "unblockPeer",
  "revokeBond",
  "getBonds",
  "sendChat",
  "listChatRooms",
  "createChatRoom",
  "inviteToChatRoom",
  "leaveChatRoom",
  "sendChatRoomMessage",
  "dismissChatRoom",
  // EM-P: readLibraryItemContent / listLibraryItems / listAllLocalFiles are NOT
  // owner-only anymore — family sessions reach them and are scoped to their own
  // note area server-side (node-service-fileshare). Other library surfaces stay
  // owner-only.
  "libraryRead",
  "openLibraryItem",
  "readLocalFileContent",
  "pinLibraryItemExternal",
  "discoverPublishedLibrary",
  "setLibraryItemPublished",
  "exportLibraryItemToIpfs",
  "verifyLibraryItemIpfsGateway",
  "publishWebContentEntry",
  // EM-P: owner-vault/mesh surfaces explicitly denied for family sessions
  // (router gate + catalog `owner-only: …` impl check in node-service-impl).
  "knowledgeQuery",
  "sendChatAttachment",
  "shareFile",
  "sendChatRoomAttachment",
  "createTerminalSession",
  "renameTerminalSession",
  "listTerminalSessions",
  "terminalExec",
  // Pi / Envoy Harness / closeTerminalSession: gated by CODING_GATED_RPC
  // so family profiles with codingEnabled can use Coding assistants.
  "restartOpenClaw",
  "saveWebSearchEnabled",
  "saveSkillApiKeys",
  "enableEnvoyLocal",
  "declineEnvoyLocalAutoProvision",
  "disableEnvoyLocal",
  "startEnvoyLocal",
  "stopEnvoyLocal",
  "restartEnvoyLocal",
  "cancelEnvoyLocalDownload",
  "downloadEnvoyLocalModel",
  "setEnvoyLocalDownloadRegion",
  "setEnvoyLocalActiveModel",
  "deleteEnvoyLocalModel",
  "updateEnvoyLocalServerParams",
  "resetEnvoyLocalServerParams",
  "updateEnvoyLocalEngine",
  "enableEnvoyLocalEmbed",
  "stopEnvoyLocalEmbed",
  "disableEnvoyLocalEmbed",
  "setEnvoyLocalEmbedActiveModel",
  // Phase 71 — engine install mutates the shared runtime root (admin action).
  "installEnvoyLocalStrata",
  "cancelEnvoyLocalStrataInstall",
  // Phase 71C — model lifecycle mutates engine state / disk (admin actions).
  "downloadEnvoyLocalStrataModel",
  "startEnvoyLocalStrata",
  "stopEnvoyLocalStrata",
  "uninstallEnvoyLocalStrataModel",
  "setEnvoyLocalStrataActiveModel",
  "cancelEnvoyLocalStrataDownload",
  "registerEnvoyLocalStrataProvider",
  "setEnvoyLocalStrataDownloadRegion",
  "uninstallEnvoyLocalStrata",
  "checkEnvoyLocalStrataUpdate",
  "updateEnvoyLocalStrata",
  "createWanJoinInvite",
  "createCompanyInvite",
  "listCompanyInvites",
  "revokeCompanyInvite",
  "revokeAuthorizedDevice",
  "mergeAuthorizedDevices",
  "pruneRevokedDevices",
  "setBackgroundService",
  "createFamilyProfile",
  "deleteFamilyProfile",
  "wipeFamilyProfile",
  "generateFamilyInviteToken",
  "getPairingPayload",
  "syncPairingKioskFromConfig",
  "getHomeFsInfo",
  "listHomeFsEntries",
  "discoverObsidianVaults",
  "openDesktopApp",
  "getExtAgentProjectPath",
  "setExtAgentProjectPath",
  "previewHomeFsFile",
  "runMmxMediaCommand",
  "revealHomeFsPath",
  "uploadEnvoyAttachment",
  "buildAgentAttachmentContext",
  "getChatDrafts",
  "deleteChatDraft",
  "reindexRagKnowledge",
  "testRagEmbedding",
  "testChatModel",
  "askHomeModel",
  "saveExternalMcpSearchAsNote",
  "listExternalMcpKnowledge",
  "importLinkedObsidianNotes",
  "importExternalMcpKnowledge",
  "exportNotesToLinkedObsidian",
  "exportNotesToMcp",
  "convertLibraryItemToMarkdown",
  // Phase 60 provenance can expose worker/model/transport and artifact lineage.
  "chainGetStepProvenance",
  "shopUpdateProfile",
  "shopUpsertListing",
  "shopSetListingStatus",
  "shopDeleteListing",
  "marketBrowseSuggestions",
  "marketClearSearchHistory",
  "shopDraftListing",
  "shopSaveListingMedia",
  "shopGetListingMedia",
  "marketReportSeller",
  "marketSuggestSellerReply",
]);

const CODING_DENIED_MSG =
  "Coding assistants are disabled for this family profile. Ask the home-node owner to enable them in Settings → Family."

/** RPCs gated by per-profile `codingEnabled` (owner opt-in for family). */
export const CODING_GATED_RPC = new Set<string>([
  "askEnvoyHarness",
  "startEnvoyHarnessTurn",
  "getEnvoyHarnessTurnStatus",
  "getEnvoyHarnessChatHistory",
  // listEnvoyHarnessChats: soft-deny in impl (returns []) — not hard-gated.
  "createEnvoyHarnessChat",
  "updateEnvoyHarnessChat",
  "createCodingReviewInvite",
  "listEhMeshWorkItems",
  "enqueueEhMeshWorkItem",
  "dismissEhMeshWorkItem",
  "createEhMeshWorkInvite",
  "runEhMeshWorkItemNow",
  "listCodingHeartbeats",
  "createCodingHeartbeat",
  "updateCodingHeartbeat",
  "deleteCodingHeartbeat",
  "runCodingHeartbeatNow",
  "askCodingHarness",
  "setCodingHarnessRuntime",
  "clearCodingHarnessRuntime",
  "listCodingSchedules",
  "createCodingSchedule",
  "updateCodingSchedule",
  "deleteCodingSchedule",
  "runCodingScheduleNow",
  "openEnvoyHarnessChat",
  "removeEnvoyHarnessChat",
  "deleteEnvoyHarnessChatTurn",
  "getEnvoyHarnessTurnReview",
  "revertEnvoyHarnessTurn",
  "acceptEnvoyHarnessTurnReview",
  "revertEnvoyHarnessTurnFiles",
  "openEnvoyHarnessFile",
  "getEnvoyHarnessCommandCatalog",
  "recordEnvoyHarnessUxEvent",
  "resetEnvoyHarnessChat",
  "resumeEnvoyHarnessSession",
  "getEnvoyHarnessStatus",
  "setEnvoyHarnessProjectPath",
  "setEnvoyHarnessAutoRunPolicy",
  "setEnvoyHarnessDecision",
  "setEnvoyHarnessCollaborationMode",
  "listEnvoyHarnessPeers",
  "invokeEnvoyHarnessEhui",
  "cancelEnvoyHarnessTurn",
  "ensurePiTerminalSession",
  "ensureEnvoyTerminalSession",
  "sendToPi",
  "getPiStatus",
  "restartPi",
  "piRespondToProposal",
  "ehRespondToUserQuestion",
  "ehRespondToPermission",
  // Allow/deny a Coding session's tool prompt (catalog ACP agents).
  "codingRespondToPermission",
  // Answer a Coding session's ask_user card (catalog ACP agents).
  "codingRespondToUserQuestion",
  // Stop Pi/Envoy TUI sessions started via coding surfaces.
  "closeTerminalSession",
  // Project folder picker for Coding (Pi / EH) on family clients.
  "getHomeFsInfo",
  "listHomeFsEntries",
])

/**
 * What an **attached product** may call.
 *
 * The owner-only list above is a *deny-list*, so before this a product scope was
 * refused that list and allowed everything else — measured on a real node, a product
 * session could call `getNodeStatus` and would have been allowed any other unlisted
 * method too. A product is a different kind of caller from a family member: it is a
 * separate application, not a person, so the honest default is **nothing**, plus what
 * its job needs.
 *
 * The coding surface is listed because that is what an attached EnvoyDev attaches
 * *for* — and every one of those is *also* gated by the product's capability grant
 * (`mayCallerUseCoding`), so this list is a boundary rather than a permission. Terminals
 * stay owner-only: a product runs its own tooling in its own process.
 */
const PRODUCT_ALLOWED_RPC_METHODS = new Set<string>([
  // Diagnostics: a product needs to know whether the node it attached to is healthy.
  "getNodeStatus",
  ...CODING_GATED_RPC,
])

/**
 * True when an attached product must **not** call this RPC.
 *
 * Owner-only methods are refused by their own gate first, so this only has to answer
 * "is this within what a product may do at all".
 */
export function isProductDeniedRpcMethod(method: string): boolean {
  return !PRODUCT_ALLOWED_RPC_METHODS.has(method)
}

/** True when a thin-client family session must not call this RPC. */
export function isOwnerOnlyRpcMethod(method: string): boolean {
  // Coding-gated RPCs (Pi / EH / project picker / close coding TUI) are
  // intentionally NOT owner-only — mayCallerUseCoding() enforces access.
  if (CODING_GATED_RPC.has(method)) return false
  // Soft-deny list is open to all callers (returns [] when coding denied).
  if (method === "listEnvoyHarnessChats") return false
  if (OWNER_ONLY_RPC_METHODS.has(method)) return true
  // All terminal* assist / session surfaces (many methods; keep prefix).
  if (method.startsWith("terminal")) return true
  return false
}

/**
 * Route a JSON-RPC method call to the appropriate NodeService method.
 *
 * Extracted from {@link WsServer.routeToNodeService} so both WebSocket and
 * libp2p client-proxy transports can share the same routing logic.
 */
export async function routeRpcMethod(
  ns: NodeService,
  method: string,
  params: Record<string, unknown>,
): Promise<unknown> {
  if (isOwnerOnlyRpcMethod(method)) {
    requireOwnerProfile(`call ${method}`);
  }
  const productCallerProfile = getRpcCaller()?.profileId;
  if (isProductScope(productCallerProfile) && isProductDeniedRpcMethod(method)) {
    throw new Error(
      `Attached apps cannot use ${method}. ${productFromScope(productCallerProfile)} can ask the ` +
        `owner to grant it more, or do this in its own process.`,
    );
  }
  if (CODING_GATED_RPC.has(method)) {
    if (!(await ns.mayCallerUseCoding())) {
      throw new Error(CODING_DENIED_MSG);
    }
  }
  switch (method as RpcMethods) {
    case "attachLocalProduct":
      // Loopback-only and pre-auth, both enforced by the transport: this hands out a
      // session, so reachable from the network it would let a device issue itself a
      // credential. The scope it grants is the product's own (`product:<Name>`).
      return ns.attachLocalProduct({
        product: params.product === undefined ? undefined : String(params.product),
        version: params.version === undefined ? undefined : String(params.version),
      });
    case "getProfile":
      return ns.getProfile();
    case "getOwnerDidPresentation":
      return ns.getOwnerDidPresentation();
    case "resolveDidImport":
      return ns.resolveDidImport(String(params.input ?? ""));
    case "cacheDidContactKey":
      return ns.cacheDidContactKey({
        ownerId: String(params.ownerId ?? ""),
        publicKeyPem: String(params.publicKeyPem ?? ""),
      });
    case "getPeerReputationSummary":
      return ns.getPeerReputationSummary(params.peerOwnerId as string);
    case "getHumanProfile":
      return ns.getHumanProfile();
    case "updateHumanProfile":
      return ns.updateHumanProfile(params as any);
    case "setPublicProfileThumbnail":
      return ns.setPublicProfileThumbnail({
        contentBase64: String(params.contentBase64 ?? ""),
        mimeType: params.mimeType as import("@envoymesh/api").SetPublicProfileThumbnailParams["mimeType"],
      });
    case "upsertProfileGalleryPhoto":
      return ns.upsertProfileGalleryPhoto({
        contentBase64: String(params.contentBase64 ?? ""),
        mimeType: params.mimeType as import("@envoymesh/api").UpsertProfileGalleryPhotoParams["mimeType"],
        visibility: params.visibility as import("@envoymesh/api").UpsertProfileGalleryPhotoParams["visibility"],
        label: params.label != null ? String(params.label) : undefined,
        photoId: params.photoId != null ? String(params.photoId) : undefined,
      });
    case "removeProfileGalleryPhoto":
      return ns.removeProfileGalleryPhoto({ vaultRelativePath: String(params.vaultRelativePath ?? "") });
    case "updateProfileGalleryPhotoVisibility":
      return ns.updateProfileGalleryPhotoVisibility({
        vaultRelativePath: String(params.vaultRelativePath ?? ""),
        visibility: params.visibility as import("@envoymesh/api").UpdateProfileGalleryPhotoVisibilityParams["visibility"],
      });
    case "getPeerProfile":
      return ns.getPeerProfile(String(params.ownerId ?? ""));
    case "listPeerProfiles":
      return ns.listPeerProfiles();
    case "requestPeerProfile":
      return ns.requestPeerProfile(String(params.ownerId ?? ""));
    case "syncProfileToBonds":
      return ns.syncProfileToBonds();
    case "refreshBondPeerProfiles":
      return ns.refreshBondPeerProfiles();
    case "getAgentIdentity":
      return ns.getAgentIdentity();
    case "updateAgentIdentity":
      return ns.updateAgentIdentity(params.content as string);
    case "sendHello":
      return ns.sendHello(
        params.targetOwnerId as string,
        params.profile as any,
        params.message as string,
        params.introProposalMessageId
          ? { introProposalMessageId: params.introProposalMessageId as string }
          : undefined,
      );
    case "acceptHello":
      return ns.acceptHello(params.messageId as string);
    case "declineHello":
      return ns.declineHello(params.messageId as string, params.reason as string | undefined);
    case "blockPeer":
      return ns.blockPeer(params.peerOwnerId as string);
    case "unblockPeer":
      return ns.unblockPeer(params.peerOwnerId as string);
    case "revokeBond":
      return ns.revokeBond(params.peerOwnerId as string);
    case "getBonds":
      return ns.getBonds();
    case "listPendingSocialIntroProposals":
      return ns.listPendingSocialIntroProposals();
    case "approveSocialIntroCommitment":
      return ns.approveSocialIntroCommitment(params.messageId as string);
    case "declineSocialIntroProposal":
      return ns.declineSocialIntroProposal(params.messageId as string);
    case "sendChat":
      return ns.sendChat(
        params.targetOwnerId as string,
        params.text as string,
        params.attachments as SendChatParams["attachments"],
        typeof params.listingId === "string" ? params.listingId : undefined,
      );
    // Phase 38/42 — Voice/Video Calls
    case "sendCallInvite":
      return ns.sendCallInvite(
        params.targetOwnerId as string,
        params.sdpOffer as string,
        params.iceServers as
          | { urls: string; username?: string; credential?: string }[]
          | undefined,
        params.callType as import("@envoymesh/api").CallMediaType | undefined,
      );
    case "sendCallReinvite":
      return ns.sendCallReinvite(
        params.callId as string,
        params.sdpOffer as string,
        params.iceServers as
          | { urls: string; username?: string; credential?: string }[]
          | undefined,
        params.reason as "path1_timeout" | "path1_failed" | undefined,
      );
    case "acceptCallInvite":
      return ns.acceptCallInvite(
        params.callId as string,
        params.sdpAnswer as string,
        params.iceServers as
          | { urls: string; username?: string; credential?: string }[]
          | undefined,
      );
    case "declineCallInvite":
      return ns.declineCallInvite(params.callId as string, (params.reason as string) ?? "declined");
    case "endCall":
      return ns.endCall(params.callId as string);
    case "setCallMuted":
      return ns.setCallMuted(params.callId as string, Boolean(params.muted));
    case "sendIceCandidate":
      return ns.sendIceCandidate(params.callId as string, params.candidate as {
        candidate: string;
        sdpMid: string | null;
        sdpMLineIndex: number | null;
        usernameFragment?: string | null;
      });
    // Phase 31I — Push Notifications
    case "registerPushToken":
      ns.registerPushToken({
        platform: String(params.platform ?? "android"),
        token: String(params.token ?? ""),
        ownerId: String(params.ownerId ?? ""),
        deviceId: params.deviceId !== undefined ? String(params.deviceId) : undefined,
        tokenType: params.tokenType === "voip" ? "voip" : "alert",
        profileId: params.profileId !== undefined ? String(params.profileId) : undefined,
      });
      return undefined;
    case "unregisterPushToken":
      return ns.unregisterPushToken(String(params.deviceId ?? ""));
    case "chainPlan":
      return ns.chainPlan(params as unknown as ChainPlanParams);
    case "chainLaunch":
      return ns.chainLaunch(params as unknown as ChainLaunchParams);
    case "chainGetState":
      return ns.chainGetState(params as unknown as ChainGetStateParams);
    case "chainGetStepProvenance":
      return ns.chainGetStepProvenance(
        params as unknown as import("@envoymesh/api").ChainGetStepProvenanceParams,
      );
    case "chainListActive":
      return ns.chainListActive((params as unknown as ChainListActiveParams | undefined) ?? {});
    case "chainListObserved":
      return ns.chainListObserved?.(
        (params as unknown as import("@envoymesh/api").ChainListObservedParams | undefined) ?? {},
      ) ?? { chains: [] };
    case "chainCancel":
      return ns.chainCancel(params as unknown as ChainCancelParams);
    case "chainReassignSubtask":
      return ns.chainReassignSubtask?.(
        params as unknown as import("@envoymesh/api").ChainReassignSubtaskParams,
      ) ?? {
        ok: false,
        chainId: (params as { chainId?: string })?.chainId ?? "",
        subtaskId: (params as { subtaskId?: string })?.subtaskId ?? "",
        error: "unsupported",
      };
    case "chainReclaimAssigner":
      return ns.chainReclaimAssigner?.(
        params as unknown as import("@envoymesh/api").ChainReclaimAssignerParams,
      ) ?? {
        ok: false,
        chainId: (params as { chainId?: string })?.chainId ?? "",
        reason: "unsupported",
      };
    case "chainCancelDelegated":
      return ns.chainCancelDelegated?.(
        params as unknown as import("@envoymesh/api").ChainCancelDelegatedParams,
      ) ?? {
        ok: false,
        chainId: (params as { chainId?: string })?.chainId ?? "",
        reason: "unsupported",
      };
    case "chainRetryInputDelivery":
      return ns.chainRetryInputDelivery?.(
        params as unknown as import("@envoymesh/api").ChainRetryInputDeliveryParams,
      ) ?? {
        ok: false,
        chainId: (params as { chainId?: string })?.chainId ?? "",
        retried: 0,
        verified: 0,
        failed: 0,
        error: "unsupported",
      };
    case "chainListReports":
      return ns.chainListReports((params as unknown as ChainListReportsParams | undefined) ?? {});
    case "chainGetReport":
      return ns.chainGetReport(params as unknown as ChainGetReportParams);
    case "chainPinReport":
      return ns.chainPinReport(params as unknown as ChainPinReportParams);
    case "chainDeleteReport":
      return ns.chainDeleteReport(params as unknown as ChainDeleteReportParams);
    case "chainSetBidStrategy":
      return ns.chainSetBidStrategy(params as unknown as ChainSetBidStrategyParams);
    case "chainGetBidStrategy":
      return ns.chainGetBidStrategy(params as unknown as ChainGetBidStrategyParams);
    case "chainEvaluateBids":
      return ns.chainEvaluateBids(params as unknown as ChainEvaluateBidsParams);
    case "chainCounterBid":
      return ns.chainCounterBid(params as unknown as ChainCounterBidParams);
    case "chainRebalance":
      return ns.chainRebalance(params as unknown as ChainRebalanceParams);
    case "chainGetDefaults":
      return ns.chainGetDefaults((params as unknown as ChainGetDefaultsParams) ?? {});
    case "chainSetDefaults":
      return ns.chainSetDefaults(params as unknown as ChainSetDefaultsParams);
    case "chainPreviewGoal":
      return ns.chainPreviewGoal(params as unknown as ChainPreviewGoalParams);
    case "agentNetworkDiagnosticsSnapshot":
      return ns.agentNetworkDiagnosticsSnapshot();
    case "agentNetworkSimulate":
      return ns.agentNetworkSimulate(
        params as unknown as import("@envoymesh/api").AgentNetworkSimulationParams,
      );
    case "agentNetworkExportDiagnostics":
      return ns.agentNetworkExportDiagnostics(
        (params as { simulationId?: string } | undefined) ?? {},
      );
    case "chainStartFromGoal":
      return ns.chainStartFromGoal(params as unknown as ChainStartFromGoalParams);
    case "chainResolveIteration":
      return ns.chainResolveIteration(
        params as unknown as import("@envoymesh/api").ChainResolveIterationParams,
      );
    case "chainResolveSpeculation":
      return ns.chainResolveSpeculation(
        params as unknown as import("@envoymesh/api").ChainResolveSpeculationParams,
      );
    case "chainExportCosts":
      return ns.chainExportCosts(params as unknown as ChainExportCostsParams);
    case "chainListRecipes":
      return ns.chainListRecipes((params as unknown as ChainListRecipesParams | undefined) ?? {});
    case "chainSaveRecipe":
      return ns.chainSaveRecipe(params as unknown as ChainSaveRecipeParams);
    case "chainDeleteRecipe":
      return ns.chainDeleteRecipe(params as unknown as ChainDeleteRecipeParams);
    case "chainProbeReachability":
      return ns.chainProbeReachability(
        (params as unknown as ChainProbeReachabilityParams) ?? { ownerIds: [] },
      );
    case "sendAgentChat":
      return ns.sendAgentChat(params.targetOwnerId as string, params.text as string);
    case "sendChatAttachment":
      return ns.sendChatAttachment({
        targetOwnerId: params.targetOwnerId as string,
        filename: params.filename as string,
        contentBase64: params.contentBase64 as string,
        mimeType: params.mimeType as string | undefined,
        caption: params.caption as string | undefined,
        sensitivity: params.sensitivity as "public" | "friends" | "private" | undefined,
        // Voice notes (and Social) pass chatText — including "" — so the node
        // uses sendChat + attachment linking. Omitting this forced the
        // local-only file-share row and left EnvoyGo without a messageId.
        chatText: params.chatText as string | undefined,
        recordInChat: params.recordInChat as boolean | undefined,
      });
    case "readLibraryItemContent":
      return ns.readLibraryItemContent({
        relativePath: params.relativePath as string,
        maxBytes: params.maxBytes as number | undefined,
        offset: params.offset as number | undefined,
      });
    case "listChatHistory": {
      const peerOwnerId =
        (typeof params.peerOwnerId === "string" && params.peerOwnerId.trim()
          ? params.peerOwnerId
          : typeof params.targetOwnerId === "string"
            ? params.targetOwnerId
            : "") as string;
      return ns.listChatHistory(peerOwnerId, params.limit as number | undefined);
    }
    case "listChatRooms":
      return ns.listChatRooms();
    case "createChatRoom":
      return ns.createChatRoom(params.title as string, params.memberOwnerIds as string[]);
    case "inviteToChatRoom":
      return ns.inviteToChatRoom(params.roomId as string, params.memberOwnerIds as string[]);
    case "leaveChatRoom":
      return ns.leaveChatRoom(params.roomId as string);
    case "removeMembersFromChatRoom":
      return ns.removeMembersFromChatRoom(params.roomId as string, params.memberOwnerIds as string[]);
    case "renameChatRoom":
      return ns.renameChatRoom(params.roomId as string, params.title as string);
    case "dismissChatRoom":
      return ns.dismissChatRoom(params.roomId as string);
    case "sendChatRoomMessage":
      return ns.sendChatRoomMessage(params.roomId as string, params.text as string);
    case "sendChatRoomAttachment":
      return ns.sendChatRoomAttachment({
        roomId: params.roomId as string,
        filename: params.filename as string,
        contentBase64: params.contentBase64 as string,
        mimeType: params.mimeType as string | undefined,
        caption: params.caption as string | undefined,
        sensitivity: params.sensitivity as "public" | "friends" | "private" | undefined,
      });
    case "listAgentActivity":
      return ns.listAgentActivity({
        since: params.since as string | undefined,
        until: params.until as string | undefined,
        limit: params.limit as number | undefined,
        correlationId: params.correlationId as string | undefined,
        domain: params.domain as import("@envoymesh/api").AgentActivityDomain | undefined,
        remoteOwnerId: params.remoteOwnerId as string | undefined,
      });
    case "getAutonomyDigest": {
      const period =
        params.period === "weekly" || params.period === "daily" ? params.period : "daily";
      return ns.getAutonomyDigest(period);
    }
    case "getContextMemoryStatus":
      return ns.getContextMemoryStatus();
    case "listContextMemoryFacts":
      return ns.listContextMemoryFacts();
    case "forgetContextMemoryFact":
      return ns.forgetContextMemoryFact(String(params.id ?? ""));
    case "pinContextMemoryFact":
      return ns.pinContextMemoryFact(String(params.id ?? ""), params.pinned === true);
    case "retryContextMemoryInstall":
      return ns.retryContextMemoryInstall();
    case "listCommerceReceipts":
      return ns.listCommerceReceipts({
        counterpartyOwnerId: params.counterpartyOwnerId as string | undefined,
        limit: params.limit as number | undefined,
      });
    case "recordCommerceReceipt":
      return ns.recordCommerceReceipt({
        taskId: String(params.taskId ?? ""),
        mandateId: params.mandateId as string | undefined,
        counterpartyOwnerId: String(params.counterpartyOwnerId ?? ""),
        documentId: String(params.documentId ?? ""),
        summary: params.summary as string | undefined,
        cid: params.cid as string | undefined,
      });
    case "listAuditEvents":
      return ns.listAuditEvents({
        correlationId: params.correlationId as string | undefined,
        taskId: params.taskId as string | undefined,
        since: params.since as string | undefined,
        until: params.until as string | undefined,
        limit: params.limit as number | undefined,
      });
    case "listTaskJournalEntries":
      return ns.listTaskJournalEntries({
        taskId: params.taskId as string | undefined,
        limit: params.limit as number | undefined,
      });
    case "getCostSummary":
      return ns.getCostSummary({
        since: params.since as string | undefined,
        until: params.until as string | undefined,
        providerId: params.providerId as string | undefined,
        taskType: params.taskType as string | undefined,
      });
    case "runCostRollupRetention":
      return ns.runCostRollupRetention();
    case "listAgentCards":
      return ns.listAgentCards();
    case "getLocalAgentNetworkWorkerCard":
      return ns.getLocalAgentNetworkWorkerCard();
    case "getAgentCard":
      return ns.getAgentCard(params.ownerId as string);
    case "requestAgentCard":
      return ns.requestAgentCard(params.targetOwnerId as string);
    case "refreshAgentNetworkWorkers":
      return ns.refreshAgentNetworkWorkers();
    case "ensureFleetWorkersJoinAndLease":
      return ns.ensureFleetWorkersJoinAndLease(params as EnsureFleetWorkersParams);
    case "getTaskResult":
      return ns.getTaskResult(params.taskId as string);
    case "listPendingApprovals":
      return ns.listPendingApprovals();
    case "approvePendingApproval":
      return ns.approvePendingApproval(params.itemId as string, params.notes as string | undefined);
    case "rejectPendingApproval":
      return ns.rejectPendingApproval(params.itemId as string, params.notes as string | undefined);
    case "deleteChatMessage":
      return ns.deleteChatMessage(params.peerOwnerId as string, params.messageId as string);
    case "clearChatHistory":
      return ns.clearChatHistory(params.peerOwnerId as string);
    case "markRead":
      return ns.markRead(params.targetOwnerId as string, params.upToMessageId as string | undefined);
    case "getChatDrafts":
      return ns.getChatDrafts(params.threadPeerOwnerId as string | undefined);
    case "deleteChatDraft":
      return ns.deleteChatDraft(params.draftId as string);
    case "searchPeers":
      return ns.searchPeers(params as any);
    case "getNearbyDiscoveredPeers":
      return ns.getNearbyDiscoveredPeers();
    case "refreshNearbyDiscovery":
      return ns.refreshNearbyDiscovery();
    case "shareFile":
      return ns.shareFile(params.targetOwnerId as string, params.file as any);
    case "acceptShare":
      return ns.acceptShare(params.shareId as string, params.savePath as string);
    case "declineShare":
      return ns.declineShare(params.shareId as string);
    case "listPendingShareOffers":
      return ns.listPendingShareOffers();
    case "listLibraryItems":
      return ns.listLibraryItems(params as ListLibraryItemsParams | undefined);
    case "listAllLocalFiles":
      return ns.listAllLocalFiles(params as import("@envoymesh/api").ListAllLocalFilesParams | undefined);
    case "readLocalFileContent":
      return ns.readLocalFileContent({
        source: params.source as import("@envoymesh/api").LocalFileSource,
        relativePath: params.relativePath as string,
        documentId: params.documentId as string | undefined,
        maxBytes: params.maxBytes as number | undefined,
        offset: params.offset as number | undefined,
      });
    case "openLocalFile":
      return ns.openLocalFile({
        source: params.source as import("@envoymesh/api").LocalFileSource,
        relativePath: params.relativePath as string,
      });
    case "setLibraryItemPublished":
      return ns.setLibraryItemPublished(params.documentId as string, params.published as boolean);
    case "exportLibraryItemToIpfs":
      return ns.exportLibraryItemToIpfs(params.documentId as string);
    case "pinLibraryItemExternal":
      return ns.pinLibraryItemExternal(params.documentId as string);
    case "getIpfsEngineStatus":
      return ns.getIpfsEngineStatus();
    case "getRagIndexStatus":
      return ns.getRagIndexStatus();
    case "reindexRagKnowledge":
      return ns.reindexRagKnowledge(
        params && typeof params === "object"
          ? { force: (params as { force?: boolean }).force !== false }
          : undefined,
      );
    case "testRagEmbedding":
      return ns.testRagEmbedding();
    case "testChatModel":
      return ns.testChatModel();
    case "saveExternalMcpSearchAsNote":
      return ns.saveExternalMcpSearchAsNote({
        query: params.query as string,
        title: params.title as string | undefined,
        sensitivity: params.sensitivity as "public" | "friends" | "private" | undefined,
      });
    case "listExternalMcpKnowledge":
      return ns.listExternalMcpKnowledge(
        params as import("@envoymesh/api").ListExternalMcpKnowledgeParams | undefined,
      );
    case "importLinkedObsidianNotes":
      return ns.importLinkedObsidianNotes(
        params as unknown as import("@envoymesh/api").ImportLinkedObsidianNotesParams,
      );
    case "importExternalMcpKnowledge":
      return ns.importExternalMcpKnowledge(
        params as unknown as import("@envoymesh/api").ImportExternalMcpKnowledgeParams,
      );
    case "exportNotesToLinkedObsidian":
      return ns.exportNotesToLinkedObsidian(
        params as unknown as import("@envoymesh/api").ExportNotesToLinkedObsidianParams,
      );
    case "exportNotesToMcp":
      return ns.exportNotesToMcp(
        params as unknown as import("@envoymesh/api").ExportNotesToMcpParams,
      );
    case "verifyLibraryItemIpfsGateway":
      return ns.verifyLibraryItemIpfsGateway({
        documentId: params.documentId as string,
        gatewayUrl: params.gatewayUrl as string | undefined,
      });
    case "importToLibrary":
      return ns.importToLibrary({
        relativePath: params.relativePath as string,
        contentBase64: params.contentBase64 as string,
        mimeType: params.mimeType as string | undefined,
      });
    case "convertLibraryItemToMarkdown":
      return ns.convertLibraryItemToMarkdown({
        documentId: params.documentId as string | undefined,
        relativePath: params.relativePath as string | undefined,
      });
    case "createNote":
      return ns.createNote({
        filename: params.filename as string,
        content: params.content as string,
        subfolder: params.subfolder as string | undefined,
        sensitivity: params.sensitivity as "public" | "friends" | "private" | undefined,
        alsoPublishAsBlog: params.alsoPublishAsBlog === true,
      });
    case "deleteVaultItem":
      return ns.deleteVaultItem({
        relativePath: params.relativePath as string,
      });
    case "resolveLibraryItemPath":
      return ns.resolveLibraryItemPath(params.relativePath as string);
    case "openLibraryItem":
      return ns.openLibraryItem(params.relativePath as string);
    case "revealLibraryItemInFileManager":
      return ns.revealLibraryItemInFileManager(params.relativePath as string);
    case "discoverPublishedLibrary":
      return ns.discoverPublishedLibrary(params as DiscoverPublishedLibraryParams | undefined);
    case "libraryRead":
      return ns.libraryRead(params as unknown as LibraryReadParams);
    case "publishWebContentEntry":
      return ns.publishWebContentEntry(params as unknown as PublishWebContentParams);
    case "ensureDefaultWebSite":
      return ns.ensureDefaultWebSite();
    case "listWebContentSections":
      return ns.listWebContentSections();
    case "listFeedPosts":
      return ns.listFeedPosts();
    case "listFeedTimeline":
      return ns.listFeedTimeline(
        params && typeof params === "object"
          ? {
              before: typeof params.before === "string" ? params.before : undefined,
              beforeUrl: typeof params.beforeUrl === "string" ? params.beforeUrl : undefined,
              limit: typeof params.limit === "number" ? params.limit : undefined,
            }
          : undefined,
      );
    case "listBlogPosts":
      return ns.listBlogPosts();
    case "deleteWebContentEntry":
      return ns.deleteWebContentEntry(params as unknown as DeleteWebContentParams);
    case "listFeedNotifications":
      return ns.listFeedNotifications();
    case "dismissFeedNotification":
      return ns.dismissFeedNotification(params.id as string);
    case "dismissAllFeedNotifications":
      return ns.dismissAllFeedNotifications();
    case "listContentEngageNotifications":
      return ns.listContentEngageNotifications();
    case "dismissContentEngageNotifications":
      return ns.dismissContentEngageNotifications({
        surface:
          params.surface === "feed" || params.surface === "blog" || params.surface === "all"
            ? params.surface
            : "all",
      });
    case "getContentEngagement":
      return ns.getContentEngagement({ url: String(params.url ?? "") });
    case "toggleContentStar":
      return ns.toggleContentStar({ url: String(params.url ?? "") });
    case "addContentComment":
      return ns.addContentComment({
        url: String(params.url ?? ""),
        text: String(params.text ?? ""),
      });
    case "removeContentComment":
      return ns.removeContentComment({
        url: String(params.url ?? ""),
        commentId: String(params.commentId ?? ""),
      });
    case "listAgentShareProposals":
      return ns.listAgentShareProposals();
    case "dismissAgentShareProposal":
      return ns.dismissAgentShareProposal(params.proposalId as string);
    case "submitAgentShareProposal":
      return ns.submitAgentShareProposal({
        targetOwnerId: params.targetOwnerId as string,
        vaultRelativePath: params.vaultRelativePath as string,
        sensitivity: params.sensitivity as "public" | "friends" | "private",
        summary: params.summary as string | undefined,
      });
    case "getConnectionStatus":
      return ns.getConnectionStatus();
    case "getPeerConnectionInfo":
      return ns.getPeerConnectionInfo(params.peerOwnerId as string);
    case "warmContactConnection":
      return ns.warmContactConnection(
        String(params.peerOwnerId ?? ""),
        {
          ...(params.redial === true ? { redial: true } : {}),
          ...(params.verifyOnly === true ? { verifyOnly: true } : {}),
          ...(params.upgradeRelayToDirect === true ? { upgradeRelayToDirect: true } : {}),
          ...(params.keepAlive === true ? { keepAlive: true } : {}),
          ...(params.verifyConnection === true ? { verifyConnection: true } : {}),
          ...(params.force === true ? { force: true } : {}),
        },
      );
    case "getChatDiagnostics":
      return ns.getChatDiagnostics(params.peerOwnerId as string | undefined);
    case "getConnectivityDiagnostics":
      return ns.getConnectivityDiagnostics();
    case "getCircuitReservationStatus":
      return ns.getCircuitReservationStatus();
    case "getDiscoveryStatus":
      return ns.getDiscoveryStatus();
    case "getBootstrapPeers":
      return ns.getBootstrapPeers();
    case "runCapabilityDiscovery":
      return ns.runCapabilityDiscovery({
        find: params.find as boolean | undefined,
      });
    case "discoverCapabilityTopic":
      return ns.discoverCapabilityTopic(params as any);
    case "getMorningReport":
      return ns.getMorningReport({ limit: params.limit as number | undefined });
    case "requestMultiHopDiscovery":
      return ns.requestMultiHopDiscovery(params as unknown as import("@envoymesh/api").RequestMultiHopDiscoveryParams);
    case "getMultiHopDiscoverySession":
      return ns.getMultiHopDiscoverySession(params.correlationId as string);
    case "sendSyncStateUpdate":
      return ns.sendSyncStateUpdate(params as unknown as import("@envoymesh/api").SendSyncStateUpdateParams);
    case "getNodeConfig":
      return ns.getNodeConfig();
    case "updateNodeConfig":
      return ns.updateNodeConfig(params as any);
    case "getSetupSponsorFriendConfig":
      return ns.getSetupSponsorFriendConfig();
    case "getSetupSponsorFriendStatus":
      return ns.getSetupSponsorFriendStatus();
    case "runSetupSponsorFriend":
      return ns.runSetupSponsorFriend({
        forceBypassGuards: params.forceBypassGuards === true,
      });
    case "getHomeBackupStatus":
      return ns.getHomeBackupStatus();
    case "createHomeBackup":
      return ns.createHomeBackup({
        kind: params.kind === "auto" ? "auto" : params.kind === "manual" ? "manual" : undefined,
      });
    case "restoreHomeBackup":
      return ns.restoreHomeBackup({
        archivePath: String(params.archivePath ?? ""),
      });
    case "listRelays":
      return ns.listRelays();
    case "addRelay":
      return ns.addRelay(params.addr as string, params.level as number | undefined, params.region as string | undefined);
    case "removeRelay":
      return ns.removeRelay(params.relayId as string);
    case "initNode":
      return await ns.initNode(params.profileDir as string, params.options as any);
    case "getNodeStatus":
      return { status: ns.getNodeStatus() };
    case "startNode":
      await ns.startNode();
      return { success: true };
    case "stopNode":
      await ns.stopNode();
      return { success: true };
    case "advertiseTopic":
      await ns.advertiseTopic(params.topic as string);
      return { success: true };
    case "stopAdvertiseTopic":
      await ns.stopAdvertiseTopic(params.topic as string);
      return { success: true };
    case "knowledgeQuery":
      return ns.knowledgeQuery(params.question as string);
    case "draftAuthorContent":
      return ns.draftAuthorContent(
        params as unknown as import("@envoymesh/api").DraftAuthorContentParams,
      );
    case "runDocumentAgentTurn":
      return ns.runDocumentAgentTurn(params.message as string);
    case "runOwnerAgentTurn": {
      const turnOptions = {
        ...(typeof params.humanMessageId === "string" ? { humanMessageId: params.humanMessageId } : {}),
        ...(typeof params.locale === "string" && params.locale.trim() ? { locale: params.locale.trim().slice(0, 35) } : {}),
        ...(typeof params.conversationId === "string" && params.conversationId ? { conversationId: params.conversationId } : {}),
      };
      return ns.runOwnerAgentTurn(params.message as string, Object.keys(turnOptions).length ? turnOptions : undefined);
    }
    case "envoyAi":
      return ns.envoyAi(String(params.action ?? "") as import("@envoymesh/api").EnvoyAiAction, params.params as never);
    case "listSocialProxySessions":
      return ns.listSocialProxySessions();
    case "runSocialProxyPass":
      return ns.runSocialProxyPass();
    case "cancelSocialProxySession":
      return ns.cancelSocialProxySession(params.sessionId as string);
    case "listAgentCircles":
      return ns.listAgentCircles();
    case "createAgentCircle":
      return ns.createAgentCircle({
        label: params.label as string,
        memberOwnerIds: params.memberOwnerIds as string[],
        topicTags: (params.topicTags as string[]) ?? [],
      });
    case "updateAgentCircle":
      return ns.updateAgentCircle(params.circleId as string, {
        label: params.label as string | undefined,
        memberOwnerIds: params.memberOwnerIds as string[] | undefined,
        topicTags: params.topicTags as string[] | undefined,
      });
    case "deleteAgentCircle":
      return ns.deleteAgentCircle(params.circleId as string);
    case "proposeAgentCircles":
      return ns.proposeAgentCircles();
    case "meshIntelligenceReport":
      return ns.generateMeshIntelligenceReport();
    case "discoverAndCluster":
      return ns.discoverAndCluster(params.seedTopics as string[] | undefined, params.seedCapabilities as string[] | undefined);
    case "chatRagSearch":
      return ns.chatRagSearch(params.query as string, {
        ownerId: params.ownerId as string | undefined,
        maxResults: params.maxResults as number | undefined,
      });
    case "startDocumentAcquisitionJob":
      return ns.startDocumentAcquisitionJob({
        query: params.query as string,
        fileTitleHint: params.fileTitleHint as string | undefined,
        pathHint: params.pathHint as string | undefined,
      });
    case "getDocumentAcquisitionJob":
      return ns.getDocumentAcquisitionJob(params.jobId as string);
    case "listDocumentAcquisitionJobs":
      return ns.listDocumentAcquisitionJobs(params.activeOnly as boolean | undefined);
    case "cancelDocumentAcquisitionJob":
      return ns.cancelDocumentAcquisitionJob(params.jobId as string);
    case "listActiveTransfers":
      return ns.listActiveTransfers();
    case "getTransferStatus":
      return ns.getTransferStatus(params.correlationId as string);
    case "getBridgeStatus":
      return ns.getBridgeStatus();
    case "getOpenClawStatus":
      return ns.getOpenClawStatus();
    case "probeExtAgent":
      return ns.probeExtAgent({
        agentId: params.agentId as string | undefined,
      });
    case "askExtAgent":
      return ns.askExtAgent({
        prompt: String(params.prompt ?? ""),
        agentId: params.agentId as string | undefined,
        streamSessionId:
          typeof params.streamSessionId === "string"
            ? params.streamSessionId
            : undefined,
      });
    case "askCodingHarness":
      return ns.askCodingHarness(
        params as import("@envoymesh/api").AskCodingHarnessParams,
      );
    case "setCodingHarnessRuntime":
      return ns.setCodingHarnessRuntime(
        params as import("@envoymesh/api").SetCodingHarnessRuntimeParams,
      );
    case "clearCodingHarnessRuntime":
      return ns.clearCodingHarnessRuntime(
        params as import("@envoymesh/api").ClearCodingHarnessRuntimeParams,
      );
    case "getExtAgentCommandCatalog":
      return ns.getExtAgentCommandCatalog({
        agentId: params.agentId as string | undefined,
        probeModels: params.probeModels === true,
      });
    case "setExtAgentSessionModel":
      return ns.setExtAgentSessionModel({
        agentId: params.agentId as string | undefined,
        model: params.model as string | null | undefined,
      });
    case "getHomeFsInfo":
      return ns.getHomeFsInfo();
    case "listHomeFsEntries":
      return ns.listHomeFsEntries({
        path: params.path as string | undefined,
        dirsOnly: params.dirsOnly === true ? true : params.dirsOnly === false ? false : undefined,
      });
    case "discoverObsidianVaults":
      return ns.discoverObsidianVaults();
    case "openDesktopApp":
      return ns.openDesktopApp({
        app: params.app as import("@envoymesh/api").DesktopAppId,
      });
    case "getExtAgentProjectPath":
      return ns.getExtAgentProjectPath({
        agentId: params.agentId as string | undefined,
      });
    case "setExtAgentProjectPath":
      return ns.setExtAgentProjectPath({
        agentId: params.agentId as string | undefined,
        projectPath: params.projectPath as string | null | undefined,
      });
    case "previewHomeFsFile":
      return ns.previewHomeFsFile({
        path: String(params.path ?? ""),
      });
    case "runMmxMediaCommand":
      return ns.runMmxMediaCommand({
        kind: params.kind as import("@envoymesh/api").MmxMediaKind,
        prompt: typeof params.prompt === "string" ? params.prompt : undefined,
        target: typeof params.target === "string" ? params.target : undefined,
      });
    case "revealHomeFsPath":
      return ns.revealHomeFsPath({
        path: String(params.path ?? ""),
      });
    case "uploadEnvoyAttachment":
      return ns.uploadEnvoyAttachment({
        filename: String(params.filename ?? ""),
        mimeType: typeof params.mimeType === "string" ? params.mimeType : undefined,
        contentBase64: String(params.contentBase64 ?? ""),
        targetDir: typeof params.targetDir === "string" ? params.targetDir : undefined,
      });
    case "buildAgentAttachmentContext":
      return ns.buildAgentAttachmentContext({
        attachments: Array.isArray(params.attachments)
          ? (params.attachments as import("@envoymesh/api").AgentAttachmentRef[])
          : [],
      });
    case "getEnvoyAiCommandCatalog":
      return ns.getEnvoyAiCommandCatalog();
    case "restartOpenClaw":
      return ns.restartOpenClaw();
    case "getPiStatus":
      return ns.getPiStatus();
    case "restartPi":
      return ns.restartPi();
    case "getEnvoyLocalStatus":
      return ns.getEnvoyLocalStatus();
    case "enableEnvoyLocal":
      return ns.enableEnvoyLocal({
        skipModelDownload: params.skipModelDownload === true,
      });
    case "declineEnvoyLocalAutoProvision":
      return ns.declineEnvoyLocalAutoProvision();
    case "disableEnvoyLocal":
      return ns.disableEnvoyLocal();
    case "startEnvoyLocal":
      return ns.startEnvoyLocal();
    case "stopEnvoyLocal":
      return ns.stopEnvoyLocal();
    case "restartEnvoyLocal":
      return ns.restartEnvoyLocal();
    case "cancelEnvoyLocalDownload":
      return ns.cancelEnvoyLocalDownload();
    case "listEnvoyLocalInstalledModels":
      return ns.listEnvoyLocalInstalledModels();
    case "searchEnvoyLocalModels":
      return ns.searchEnvoyLocalModels({
        query: typeof params.query === "string" ? params.query : undefined,
      });
    case "downloadEnvoyLocalModel":
      return ns.downloadEnvoyLocalModel({
        modelId: String(params.modelId ?? ""),
      });
    case "setEnvoyLocalDownloadRegion": {
      const regionRaw = String(params.region ?? "auto").trim().toLowerCase();
      const region =
        regionRaw === "cn" || regionRaw === "global" || regionRaw === "auto"
          ? regionRaw
          : "auto";
      return ns.setEnvoyLocalDownloadRegion({ region });
    }
    case "setEnvoyLocalActiveModel":
      return ns.setEnvoyLocalActiveModel({
        modelId: String(params.modelId ?? ""),
      });
    case "deleteEnvoyLocalModel":
      return ns.deleteEnvoyLocalModel({
        modelId: String(params.modelId ?? ""),
      });
    case "updateEnvoyLocalServerParams":
      return ns.updateEnvoyLocalServerParams({
        serverParams: (params.serverParams ?? {}) as import("@envoymesh/api").EnvoyLocalServerParams,
      });
    case "resetEnvoyLocalServerParams":
      return ns.resetEnvoyLocalServerParams();
    case "checkEnvoyLocalEngineUpdate":
      return ns.checkEnvoyLocalEngineUpdate();
    case "updateEnvoyLocalEngine":
      return ns.updateEnvoyLocalEngine();
    case "getEnvoyLocalStrataStatus":
      return ns.getEnvoyLocalStrataStatus();
    case "listEnvoyLocalStrataCatalog":
      return ns.listEnvoyLocalStrataCatalog();
    case "installEnvoyLocalStrata":
      return ns.installEnvoyLocalStrata();
    case "cancelEnvoyLocalStrataInstall":
      return ns.cancelEnvoyLocalStrataInstall();
    case "downloadEnvoyLocalStrataModel":
      return ns.downloadEnvoyLocalStrataModel({
        familyId: String(params.familyId ?? ""),
      });
    case "startEnvoyLocalStrata":
      return ns.startEnvoyLocalStrata();
    case "stopEnvoyLocalStrata":
      return ns.stopEnvoyLocalStrata();
    case "uninstallEnvoyLocalStrataModel":
      return ns.uninstallEnvoyLocalStrataModel({
        familyId: String(params.familyId ?? ""),
      });
    case "setEnvoyLocalStrataActiveModel":
      return ns.setEnvoyLocalStrataActiveModel({
        familyId: String(params.familyId ?? ""),
        modelId: typeof params.modelId === "string" ? params.modelId : undefined,
      });
    case "cancelEnvoyLocalStrataDownload":
      return ns.cancelEnvoyLocalStrataDownload();
    case "registerEnvoyLocalStrataProvider":
      return ns.registerEnvoyLocalStrataProvider();
    case "setEnvoyLocalStrataDownloadRegion":
      return ns.setEnvoyLocalStrataDownloadRegion({
        region:
          params.region === "cn" || params.region === "global"
            ? params.region
            : "auto",
      });
    case "uninstallEnvoyLocalStrata":
      return ns.uninstallEnvoyLocalStrata({
        deleteModels: params.deleteModels === true,
      });
    case "checkEnvoyLocalStrataUpdate":
      return ns.checkEnvoyLocalStrataUpdate();
    case "updateEnvoyLocalStrata":
      return ns.updateEnvoyLocalStrata();
    case "getEnvoyLocalEmbedStatus":
      return ns.getEnvoyLocalEmbedStatus();
    case "enableEnvoyLocalEmbed":
      return ns.enableEnvoyLocalEmbed({
        skipModelDownload: params.skipModelDownload === true,
        modelId: typeof params.modelId === "string" ? params.modelId : undefined,
      });
    case "stopEnvoyLocalEmbed":
      return ns.stopEnvoyLocalEmbed();
    case "disableEnvoyLocalEmbed":
      return ns.disableEnvoyLocalEmbed();
    case "listEnvoyLocalInstalledEmbedModels":
      return ns.listEnvoyLocalInstalledEmbedModels();
    case "setEnvoyLocalEmbedActiveModel":
      return ns.setEnvoyLocalEmbedActiveModel({
        modelId: String(params.modelId ?? ""),
      });
    case "getPairingPayload":
      return ns.getPairingPayload();
    case "createWanJoinInvite":
      return ns.createWanJoinInvite({
        expiresInHours: params.expiresInHours as number | undefined,
        note: params.note as string | undefined,
        compact: params.compact as boolean | undefined,
        addressFilter: params.addressFilter as
          | "lan-paired"
          | "wan-public"
          | "all"
          | undefined,
        forceWithoutReservation: params.forceWithoutReservation as boolean | undefined,
      });
    case "applyWanJoinInvite":
      return ns.applyWanJoinInvite(String(params.token ?? ""));
    case "createCompanyInvite":
      return ns.createCompanyInvite({
        expiresInHours: params.expiresInHours as number | undefined,
        note: params.note as string | undefined,
        kind: params.kind as "company" | "family" | undefined,
      });
    case "listCompanyInvites":
      return ns.listCompanyInvites();
    case "revokeCompanyInvite":
      return ns.revokeCompanyInvite(String(params.inviteId ?? ""));
    case "redeemCompanyInvite":
      return ns.redeemCompanyInvite({
        token: String(params.token ?? ""),
        wsUrl: params.wsUrl as string | undefined,
        ownerId: params.ownerId as string | undefined,
        helloMessage: params.helloMessage as string | undefined,
      });
    case "listFamilyProfiles":
      return ns.listFamilyProfiles();
    case "shopGetProfile":
      return ns.shopGetProfile();
    case "shopUpdateProfile":
      return ns.shopUpdateProfile({
        displayName: params.displayName as string | undefined,
        bio: params.bio as string | undefined,
        tags: Array.isArray(params.tags)
          ? params.tags.map((t) => String(t))
          : undefined,
        geoHint: params.geoHint as string | null | undefined,
        defaultVisibility: params.defaultVisibility as "public" | "bonds" | undefined,
      });
    case "shopListListings":
      return ns.shopListListings({
        status: params.status as
          | "active"
          | "reserved"
          | "sold"
          | "withdrawn"
          | undefined,
      });
    case "shopUpsertListing":
      return ns.shopUpsertListing({
        listingId: params.listingId as string | undefined,
        title: String(params.title ?? ""),
        description: params.description as string | undefined,
        category: params.category as import("@envoymesh/api").ShopListingCategory | undefined,
        tags: Array.isArray(params.tags)
          ? params.tags.map((t) => String(t))
          : undefined,
        condition: params.condition as import("@envoymesh/api").ShopListingCondition | undefined,
        status: params.status as import("@envoymesh/api").ShopListingStatus | undefined,
        visibility: params.visibility as "public" | "bonds" | undefined,
        priceAmount: String(params.priceAmount ?? ""),
        priceCurrency: params.priceCurrency as string | undefined,
        geoHint: params.geoHint as string | null | undefined,
        mediaPaths: Array.isArray(params.mediaPaths)
          ? params.mediaPaths.map((p) => String(p))
          : undefined,
      });
    case "shopSetListingStatus":
      return ns.shopSetListingStatus({
        listingId: String(params.listingId ?? ""),
        status: params.status as import("@envoymesh/api").ShopListingStatus,
      });
    case "shopDeleteListing":
      return ns.shopDeleteListing({
        listingId: String(params.listingId ?? ""),
      });
    case "shopDraftListing":
      return ns.shopDraftListing({
        notes: params.notes as string | undefined,
        photoFileName: params.photoFileName as string | undefined,
      });
    case "shopSaveListingMedia":
      return ns.shopSaveListingMedia({
        filename: String(params.filename ?? "photo.jpg"),
        contentBase64: String(params.contentBase64 ?? ""),
        mimeType: params.mimeType as string | undefined,
      });
    case "shopGetListingMedia":
      return ns.shopGetListingMedia({
        listingId: String(params.listingId ?? ""),
        mediaPath: params.mediaPath as string | undefined,
      });
    case "marketSearch":
      return ns.marketSearch({
        query: params.query as string | undefined,
        limit: typeof params.limit === "number" ? params.limit : undefined,
        category: params.category as import("@envoymesh/api").ShopListingCategory | undefined,
        minPrice: params.minPrice as string | undefined,
        maxPrice: params.maxPrice as string | undefined,
        currency: params.currency as string | undefined,
      });
    case "marketBrowseSuggestions":
      return ns.marketBrowseSuggestions();
    case "marketClearSearchHistory":
      return ns.marketClearSearchHistory();
    case "marketReportSeller":
      return ns.marketReportSeller({
        sellerOwnerId: String(params.sellerOwnerId ?? ""),
        listingId: params.listingId as string | undefined,
        reason: params.reason as string | undefined,
      });
    case "marketSuggestSellerReply":
      return ns.marketSuggestSellerReply({
        listingId: String(params.listingId ?? ""),
        buyerMessage: String(params.buyerMessage ?? ""),
      });
    case "marketShareListing":
      return ns.marketShareListing({
        listingId: String(params.listingId ?? ""),
      });
    case "createFamilyProfile":
      return ns.createFamilyProfile({
        name: String(params.name ?? ""),
        avatarColor: params.avatarColor as string | undefined,
        isOwner: params.isOwner as boolean | undefined,
      });
    case "updateFamilyProfile":
      return ns.updateFamilyProfile({
        id: String(params.id ?? ""),
        name: params.name as string | undefined,
        avatarColor: params.avatarColor as string | undefined,
        active: params.active as boolean | undefined,
        aiBots: params.aiBots as import("@envoymesh/api").AiBotDefinition[] | undefined,
        extAgentEnabled: params.extAgentEnabled as boolean | undefined,
        codingEnabled: params.codingEnabled as boolean | undefined,
      });
    case "deleteFamilyProfile":
      return ns.deleteFamilyProfile(String(params.id ?? ""));
    case "wipeFamilyProfile":
      return ns.wipeFamilyProfile(String(params.id ?? ""));
    case "generateFamilyInviteToken":
      return ns.generateFamilyInviteToken({
        expiresInHours: params.expiresInHours as number | undefined,
        note: params.note as string | undefined,
      });
    case "sendFamilyMessage":
      return ns.sendFamilyMessage({
        toProfileId: String(params.toProfileId ?? ""),
        text: typeof params.text === "string" ? params.text : "",
        ...(Array.isArray(params.attachments)
          ? {
              attachments:
                params.attachments as import("@envoymesh/api").FamilyAttachmentDescriptor[],
            }
          : {}),
      });
    case "uploadFamilyAttachment":
      return ns.uploadFamilyAttachment(
        params as unknown as import("@envoymesh/api").FamilyAttachmentUploadParams,
      );
    case "readFamilyAttachment":
      return ns.readFamilyAttachment(
        params as unknown as import("@envoymesh/api").FamilyAttachmentReadParams,
      );
    case "listFamilyRooms":
      return ns.listFamilyRooms();
    case "createFamilyRoom":
      return ns.createFamilyRoom({
        title: String(params.title ?? ""),
        memberProfileIds: Array.isArray(params.memberProfileIds)
          ? params.memberProfileIds.map((m) => String(m))
          : [],
      });
    case "sendFamilyRoomMessage":
      return ns.sendFamilyRoomMessage({
        roomId: String(params.roomId ?? ""),
        text: typeof params.text === "string" ? params.text : "",
        ...(Array.isArray(params.attachments)
          ? {
              attachments:
                params.attachments as import("@envoymesh/api").FamilyAttachmentDescriptor[],
            }
          : {}),
      });
    case "syncPairingKioskFromConfig":
      return ns.syncPairingKioskFromConfig();
    case "getPairingKioskStatus":
      return ns.getPairingKioskStatus();
    case "importFleetManifest":
      return ns.importFleetManifest(params as any);
    case "listFleetManifests":
      return ns.listFleetManifests();
    case "revokeFleetManifest":
      return ns.revokeFleetManifest(String(params.manifestId ?? ""));
    case "createFleetManifest":
      return ns.createFleetManifest(params as any);
    case "pairDevice":
      return ns.pairDevice(params as any);
    case "pairSharedIdentity":
      return ns.pairSharedIdentity(params as any);
    case "updateMyListenAddrs":
      return ns.updateMyListenAddrs(params as any);
    case "pairWithHomeNode":
      return ns.pairWithHomeNode(params as any);
    case "pairThinClient":
      return ns.pairThinClient(params as any);
    case "repairSessionProfile":
      return ns.repairSessionProfile({
        profileId: String(params.profileId ?? ""),
      });
    case "revokeThinClient":
      // NOT owner-only at the router gate: self-revoke must work for any
      // paired session. The handler enforces owner-only for a provided
      // (other-device) deviceId.
      return ns.revokeThinClient(
        params as unknown as import("@envoymesh/api").RevokeThinClientParams,
      );
    case "previewFamilyInvite":
      return ns.previewFamilyInvite({
        pairingToken: String(params.pairingToken ?? ""),
        ...(typeof params.deviceId === "string" && params.deviceId.trim()
          ? { deviceId: params.deviceId.trim() }
          : {}),
      });
    case "listAuthorizedDevices":
      return ns.listAuthorizedDevices();
    case "getBackgroundService": {
      const status = await ns.getBackgroundService();
      const caller = getRpcCaller();
      if (caller?.source === "session") {
        return {
          state: status.state,
          ...(status.enabled === undefined ? {} : { enabled: status.enabled }),
          ...(status.pid === undefined ? {} : { pid: status.pid }),
          detail: status.state === "failed"
            ? "The background service on this computer needs attention. Open EnvoyMesh on that computer to see why."
            : "",
        };
      }
      return status;
    }
    case "setBackgroundService": {
      const caller = getRpcCaller();
      if (caller && caller.source !== "local") {
        throw new Error("Turn the background service on or off from EnvoyMesh on this computer.");
      }
      return ns.setBackgroundService({ enabled: params.enabled === true });
    }
    case "revokeAuthorizedDevice":
      return ns.revokeAuthorizedDevice(params as any);
    case "mergeAuthorizedDevices":
      return ns.mergeAuthorizedDevices(params as any);
    case "pruneRevokedDevices":
      return ns.pruneRevokedDevices();
    case "listDeviceRevocations":
      return ns.listDeviceRevocations();
    case "terminalExec":
      return ns.terminalExec(params as { sessionId: string; command: string });
    case "listTerminalSessions":
      return ns.listTerminalSessions();
    case "createTerminalSession":
      return ns.createTerminalSession({
        title: params.title as string | undefined,
        cwd: params.cwd as string | undefined,
        cols: params.cols as number | undefined,
        rows: params.rows as number | undefined,
      });
    case "closeTerminalSession":
      return ns.closeTerminalSession({ sessionId: String(params.sessionId ?? "") });
    case "renameTerminalSession":
      return ns.renameTerminalSession({
        sessionId: String(params.sessionId ?? ""),
        title: String(params.title ?? ""),
      });
    case "terminalAttach":
      return ns.terminalAttach({
        sessionId: String(params.sessionId ?? ""),
        cols: params.cols as number | undefined,
        rows: params.rows as number | undefined,
      });
    case "terminalRunFromNaturalLanguage":
      return ns.terminalRunFromNaturalLanguage({
        sessionId: String(params.sessionId ?? ""),
        prompt: String(params.prompt ?? ""),
      });
    case "terminalExecuteProposal":
      return ns.terminalExecuteProposal({
        sessionId: String(params.sessionId ?? ""),
        proposalId: String(params.proposalId ?? ""),
        confirmed: params.confirmed as boolean | undefined,
      });
    case "terminalSetAssistModelOverride":
      return ns.terminalSetAssistModelOverride({
        sessionId: String(params.sessionId ?? ""),
        modelName: params.modelName as string | undefined,
      });
    case "terminalGetAssistState":
      return ns.terminalGetAssistState(String(params.sessionId ?? ""));
    case "terminalExplainScrollback":
      return ns.terminalExplainScrollback({
        sessionId: String(params.sessionId ?? ""),
        topic: params.topic as string | undefined,
      });
    case "terminalSuggestCommand":
      return ns.terminalSuggestCommand({
        sessionId: String(params.sessionId ?? ""),
        partialInput: String(params.partialInput ?? ""),
      });
    case "terminalObserveStep":
      return ns.terminalObserveStep({
        sessionId: String(params.sessionId ?? ""),
        goal: params.goal as string | undefined,
        timeoutMs: params.timeoutMs as number | undefined,
        stableMs: params.stableMs as number | undefined,
      });
    case "terminalSetInlineSuggestEnabled":
      return ns.terminalSetInlineSuggestEnabled({
        sessionId: String(params.sessionId ?? ""),
        enabled: Boolean(params.enabled),
      });
    case "terminalOpenClawPlan":
      return ns.terminalOpenClawPlan({
        sessionId: String(params.sessionId ?? ""),
        prompt: String(params.prompt ?? ""),
      });
    case "terminalRunPlanStep":
      return ns.terminalRunPlanStep({
        sessionId: String(params.sessionId ?? ""),
        planId: String(params.planId ?? ""),
        stepIndex: Number(params.stepIndex ?? 0),
      });
    case "terminalEnablePrepareMode":
      return ns.terminalEnablePrepareMode({
        sessionId: String(params.sessionId ?? ""),
        enabled: Boolean(params.enabled),
      });
    case "terminalWatchStep":
      return ns.terminalWatchStep({
        sessionId: String(params.sessionId ?? ""),
        goal: String(params.goal ?? ""),
        lastScrollbackBytes: params.lastScrollbackBytes as number | undefined,
      });
    case "terminalPinContextSession":
      return ns.terminalPinContextSession({
        sessionId: String(params.sessionId ?? ""),
        contextSessionId: params.contextSessionId as string | undefined,
      });
    case "terminalDetectFailure":
      return ns.terminalDetectFailure({ sessionId: String(params.sessionId ?? "") });
    case "terminalSuggestFixFromFailure":
      return ns.terminalSuggestFixFromFailure({ sessionId: String(params.sessionId ?? "") });
    case "terminalStartGoalLoop":
      return ns.terminalStartGoalLoop({
        sessionId: String(params.sessionId ?? ""),
        goal: String(params.goal ?? ""),
        maxSteps: params.maxSteps as number | undefined,
      });
    case "terminalAdvanceGoalLoop":
      return ns.terminalAdvanceGoalLoop({ sessionId: String(params.sessionId ?? "") });
    case "terminalCancelGoalLoop":
      return ns.terminalCancelGoalLoop({ sessionId: String(params.sessionId ?? "") });
    case "terminalClearResumeGoal":
      return ns.terminalClearResumeGoal(String(params.sessionId ?? ""));
    case "terminalSendContextToAssistant":
      return ns.terminalSendContextToAssistant({
        sessionId: String(params.sessionId ?? ""),
        userPrompt: params.userPrompt as string | undefined,
        maxBytes: params.maxBytes as number | undefined,
      });
    case "terminalUpdatePlanProgress":
      return ns.terminalUpdatePlanProgress({
        sessionId: String(params.sessionId ?? ""),
        planId: String(params.planId ?? ""),
        completedStepIndex: params.completedStepIndex as number | undefined,
        skippedStepIndex: params.skippedStepIndex as number | undefined,
      });
    case "terminalGetScrollbackPreview":
      return ns.terminalGetScrollbackPreview({
        sessionId: String(params.sessionId ?? ""),
        maxBytes: params.maxBytes as number | undefined,
      });
    case "terminalResumeGoalLoop":
      return ns.terminalResumeGoalLoop({ sessionId: String(params.sessionId ?? "") });
    case "terminalEnableExecPane":
      return ns.terminalEnableExecPane({
        sessionId: String(params.sessionId ?? ""),
        enabled: Boolean(params.enabled),
      });
    case "terminalSetBackgroundWatch":
      return ns.terminalSetBackgroundWatch({
        sessionId: String(params.sessionId ?? ""),
        goal: String(params.goal ?? ""),
        stableMs: params.stableMs as number | undefined,
      });
    case "terminalClearBackgroundWatch":
      return ns.terminalClearBackgroundWatch({ sessionId: String(params.sessionId ?? "") });
    case "openInHerdr":
      return ns.openInHerdr({ cwd: params.cwd as string | undefined });
    case "terminalGetHerdrExportHint":
      return ns.terminalGetHerdrExportHint({ sessionId: String(params.sessionId ?? "") });
    case "homeTerminalWsOpen":
      return ns.homeTerminalWsOpen({ pathWithQuery: String(params.pathWithQuery ?? "") });
    case "homeTerminalWsSend":
      return ns.homeTerminalWsSend({
        dataBase64: String(params.dataBase64 ?? ""),
        ...(params.sessionId != null && String(params.sessionId).trim()
          ? { sessionId: String(params.sessionId).trim() }
          : {}),
      });
    case "homeTerminalWsClose":
      return ns.homeTerminalWsClose(
        params.sessionId != null && String(params.sessionId).trim()
          ? { sessionId: String(params.sessionId).trim() }
          : undefined,
      );
    case "forwardEnvelope":
      return ns.forwardEnvelope(params.envelope as Record<string, unknown>, params.dialHints as string[] | undefined);
    case "getOpenClawPlugins":
      return ns.getOpenClawPlugins();
    case "searchOpenClawPlugins":
      return ns.searchOpenClawPlugins(String(params.query ?? ""));
    case "getTrendingOpenClawPlugins":
      return ns.getTrendingOpenClawPlugins();
    case "installOpenClawPlugin":
      return ns.installOpenClawPlugin(String(params.name ?? ""));
    case "uninstallOpenClawPlugin":
      return ns.uninstallOpenClawPlugin(String(params.name ?? ""));
    case "saveClawhubToken":
      return ns.saveClawhubToken(String(params.token ?? ""));
    case "saveWebSearchEnabled":
      if (params.options !== undefined) {
        return ns.saveWebSearchEnabled(Boolean(params.enabled), parseWebSearchOptions(params.options));
      }
      return ns.saveWebSearchEnabled(Boolean(params.enabled));
    case "sendToOpenClaw":
      return ns.sendToOpenClaw(String(params.text ?? ""));
    case "sendToPi":
      return ns.sendToPi(String(params.text ?? ""), {
        ...(typeof params.sessionId === "string"
          ? { sessionId: params.sessionId }
          : {}),
      });
    case "getEnvoyHarnessStatus":
      return ns.getEnvoyHarnessStatus();
    case "askEnvoyHarness":
      return ns.askEnvoyHarness(String(params.text ?? ""));
    case "startEnvoyHarnessTurn":
      return ns.startEnvoyHarnessTurn(String(params.text ?? ""), {
        ...(typeof params.providerHint === "string"
          ? { providerHint: params.providerHint }
          : {}),
        ...(typeof params.costCapUsd === "number"
          ? { costCapUsd: params.costCapUsd }
          : {}),
        ...(Array.isArray(params.attachments)
          ? {
              attachments: params.attachments as import("@envoymesh/api").AgentAttachmentRef[],
            }
          : {}),
        ...(typeof params.chatId === "string" ? { chatId: params.chatId } : {}),
        ...(params.collaborationMode === "default" ||
        params.collaborationMode === "plan" ||
        params.collaborationMode === "review"
          ? { collaborationMode: params.collaborationMode }
          : {}),
      });
    case "getEnvoyHarnessTurnStatus":
      return ns.getEnvoyHarnessTurnStatus(
        typeof params.chatId === "string" ? params.chatId : undefined,
      );
    case "setEnvoyHarnessAutoRunPolicy":
      return ns.setEnvoyHarnessAutoRunPolicy(
        String(params.policy ?? ""),
      );
    case "setEnvoyHarnessDecision": {
      if (!ns.setEnvoyHarnessDecision) {
        return Promise.reject(new Error("setEnvoyHarnessDecision not supported"));
      }
      // JSON-RPC params are untyped strings; narrow / cast here so the service's
      // literal unions typecheck, then let setEnvoyHarnessDecision validate values.
      return ns.setEnvoyHarnessDecision({
        ...(typeof params.mode === "string"
          ? { mode: params.mode as "off" | "shadow" | "enforce" }
          : {}),
        ...(typeof params.backend === "string"
          ? {
              backend: params.backend as
                | "null"
                | "laya-http"
                | "jev"
                | "onnx",
            }
          : {}),
        ...(typeof params.endpoint === "string"
          ? { endpoint: params.endpoint }
          : {}),
      });
    }
    case "setEnvoyHarnessCollaborationMode":
      return ns.setEnvoyHarnessCollaborationMode(
        String(params.mode ?? ""),
        typeof params.chatId === "string" ? params.chatId : undefined,
      );
    case "getEnvoyHarnessChatHistory":
      return ns.getEnvoyHarnessChatHistory(
        typeof params.chatId === "string" ? params.chatId : undefined,
        typeof params.sinceRevision === "number" ? params.sinceRevision : undefined,
      );
    case "listEnvoyHarnessChats":
      return ns.listEnvoyHarnessChats();
    case "createEnvoyHarnessChat":
      return ns.createEnvoyHarnessChat({
        cwd: String(params.cwd ?? ""),
        title: typeof params.title === "string" ? params.title : undefined,
        forceNew: params.forceNew === true,
        model: typeof params.model === "string" ? params.model : undefined,
        endpoint: typeof params.endpoint === "string" ? params.endpoint : undefined,
        apiKey: typeof params.apiKey === "string" ? params.apiKey : undefined,
      });
    case "updateEnvoyHarnessChat":
      return ns.updateEnvoyHarnessChat({
        chatId: String(params.chatId ?? ""),
        ...(params.model !== undefined
          ? { model: params.model === null ? null : String(params.model) }
          : {}),
        ...(params.endpoint !== undefined
          ? {
              endpoint:
                params.endpoint === null ? null : String(params.endpoint),
            }
          : {}),
        ...(params.apiKey !== undefined
          ? { apiKey: params.apiKey === null ? null : String(params.apiKey) }
          : {}),
      });
    case "createCodingReviewInvite":
      return ns.createCodingReviewInvite({
        chatId: String(params.chatId ?? ""),
        peerOwnerId: String(params.peerOwnerId ?? ""),
        ...(typeof params.turnId === "string" ? { turnId: params.turnId } : {}),
      });
    case "listEhMeshWorkItems":
      return ns.listEhMeshWorkItems();
    case "enqueueEhMeshWorkItem":
      return ns.enqueueEhMeshWorkItem(
        params as unknown as import("@envoymesh/api").EnqueueEhMeshWorkInput,
      );
    case "dismissEhMeshWorkItem":
      return ns.dismissEhMeshWorkItem(String(params.id ?? ""));
    case "createEhMeshWorkInvite":
      return ns.createEhMeshWorkInvite({
        prompt: String(params.prompt ?? ""),
        cwd: String(params.cwd ?? ""),
        peerOwnerId: String(params.peerOwnerId ?? ""),
        ...(typeof params.chatId === "string" ? { chatId: params.chatId } : {}),
        ...(typeof params.title === "string" ? { title: params.title } : {}),
      });
    case "runEhMeshWorkItemNow":
      return ns.runEhMeshWorkItemNow(String(params.id ?? ""), {
        ...(typeof params.prompt === "string" ? { prompt: params.prompt } : {}),
        ...(typeof params.cwd === "string" ? { cwd: params.cwd } : {}),
        ...(typeof params.fromOwnerId === "string"
          ? { fromOwnerId: params.fromOwnerId }
          : {}),
        ...(typeof params.title === "string" ? { title: params.title } : {}),
        ...(typeof params.chatId === "string" ? { chatId: params.chatId } : {}),
      });
    case "listCodingHeartbeats":
      return ns.listCodingHeartbeats();
    case "createCodingHeartbeat":
      return ns.createCodingHeartbeat(
        params as unknown as import("@envoymesh/api").CreateCodingHeartbeatInput,
      );
    case "updateCodingHeartbeat":
      return ns.updateCodingHeartbeat(
        params as unknown as import("@envoymesh/api").UpdateCodingHeartbeatInput,
      );
    case "deleteCodingHeartbeat":
      return ns.deleteCodingHeartbeat(String(params.id ?? ""));
    case "runCodingHeartbeatNow":
      return ns.runCodingHeartbeatNow(String(params.id ?? ""));
    case "listCodingSchedules":
      return ns.listCodingSchedules();
    case "createCodingSchedule":
      return ns.createCodingSchedule(
        params as unknown as import("@envoymesh/api").CreateCodingScheduleInput,
      );
    case "updateCodingSchedule":
      return ns.updateCodingSchedule(
        params as unknown as import("@envoymesh/api").UpdateCodingScheduleInput,
      );
    case "deleteCodingSchedule":
      return ns.deleteCodingSchedule(String(params.id ?? ""));
    case "runCodingScheduleNow":
      return ns.runCodingScheduleNow(String(params.id ?? ""));
    case "openEnvoyHarnessChat":
      return ns.openEnvoyHarnessChat(String(params.chatId ?? ""));
    case "removeEnvoyHarnessChat":
      return ns.removeEnvoyHarnessChat(String(params.chatId ?? ""));
    case "deleteEnvoyHarnessChatTurn":
      return ns.deleteEnvoyHarnessChatTurn({
        turnId: String(params.turnId ?? ""),
        ...(typeof params.chatId === "string" ? { chatId: params.chatId } : {}),
      });
    case "getEnvoyHarnessTurnReview":
      return ns.getEnvoyHarnessTurnReview(String(params.turnId ?? ""));
    case "revertEnvoyHarnessTurn":
      return ns.revertEnvoyHarnessTurn(String(params.turnId ?? ""));
    case "acceptEnvoyHarnessTurnReview":
      return ns.acceptEnvoyHarnessTurnReview(
        String(params.turnId ?? ""),
        Array.isArray(params.paths)
          ? params.paths.map((path) => String(path))
          : undefined,
      );
    case "revertEnvoyHarnessTurnFiles":
      return ns.revertEnvoyHarnessTurnFiles(
        String(params.turnId ?? ""),
        Array.isArray(params.paths)
          ? params.paths.map((path) => String(path))
          : [],
      );
    case "openEnvoyHarnessFile":
      return ns.openEnvoyHarnessFile({
        path: String(params.path ?? ""),
        ...(typeof params.chatId === "string" ? { chatId: params.chatId } : {}),
      });
    case "getEnvoyHarnessCommandCatalog":
      return ns.getEnvoyHarnessCommandCatalog();
    case "recordEnvoyHarnessUxEvent":
      return ns.recordEnvoyHarnessUxEvent(params as unknown as import("@envoymesh/api").EhUxTelemetryEvent);
    case "resetEnvoyHarnessChat":
      return ns.resetEnvoyHarnessChat(
        typeof params.chatId === "string" ? params.chatId : undefined,
      );
    case "resumeEnvoyHarnessSession":
      return ns.resumeEnvoyHarnessSession({
        sessionId: String(params.sessionId ?? ""),
        ...(typeof params.chatId === "string" ? { chatId: params.chatId } : {}),
      });
    case "listEnvoyHarnessPeers":
      return ns.listEnvoyHarnessPeers();
    case "setEnvoyHarnessProjectPath":
      return ns.setEnvoyHarnessProjectPath(String(params.path ?? ""));
    case "invokeEnvoyHarnessEhui":
      return ns.invokeEnvoyHarnessEhui(
        parseEhuiInvokeRequest(params.request),
      );
    case "sendToAiBot":
      return ns.sendToAiBot(
        String(params.botId ?? ""),
        String(params.text ?? ""),
      );
    case "askHomeModel":
      return ns.askHomeModel(
        params as unknown as import("@envoymesh/api").AskHomeModelParams,
      );
    case "getHomeModelStatus":
      return ns.getHomeModelStatus();
    case "ensurePiTerminalSession":
      return ns.ensurePiTerminalSession({
        projectPath:
          typeof params.projectPath === "string" ? params.projectPath : undefined,
        sessionId: typeof params.sessionId === "string" ? params.sessionId : undefined,
        forceRestart: Boolean(params.forceRestart),
        ...(params.modelOverride &&
        typeof params.modelOverride === "object"
          ? {
              modelOverride:
                params.modelOverride as import("@envoymesh/api").PiModelOverride,
            }
          : {}),
      });
    case "ensureEnvoyTerminalSession":
      return ns.ensureEnvoyTerminalSession({
        projectPath:
          typeof params.projectPath === "string" ? params.projectPath : undefined,
        sessionId: typeof params.sessionId === "string" ? params.sessionId : undefined,
        forceRestart: Boolean(params.forceRestart),
      });
    case "piRespondToProposal":
      return ns.piRespondToProposal({
        uiRequestId: String(params.uiRequestId ?? ""),
        confirmed: Boolean(params.confirmed),
      });
    case "ehRespondToUserQuestion":
      return ns.ehRespondToUserQuestion({
        requestId: String(params.requestId ?? ""),
        value: String(params.value ?? ""),
        ...(params.optionIndex !== undefined
          ? { optionIndex: Number(params.optionIndex) }
          : {}),
        ...(Array.isArray(params.optionIndexes)
          ? {
              optionIndexes: params.optionIndexes
                .map((index) => Number(index))
                .filter((index) => Number.isInteger(index) && index >= 0),
            }
          : {}),
        ...(params.cancelled !== undefined
          ? { cancelled: Boolean(params.cancelled) }
          : {}),
      });
    case "ehRespondToPermission":
      return ns.ehRespondToPermission({
        requestId: String(params.requestId ?? ""),
        allowed: Boolean(params.allowed),
      });
    case "codingRespondToPermission":
      return ns.codingRespondToPermission({
        requestId: String(params.requestId ?? ""),
        allowed: Boolean(params.allowed),
      });
    case "codingRespondToUserQuestion":
      return ns.codingRespondToUserQuestion({
        requestId: String(params.requestId ?? ""),
        value: String(params.value ?? ""),
        ...(params.optionIndex !== undefined
          ? { optionIndex: Number(params.optionIndex) }
          : {}),
        ...(Array.isArray(params.optionIndexes)
          ? {
              optionIndexes: params.optionIndexes
                .map((index) => Number(index))
                .filter((index) => Number.isInteger(index) && index >= 0),
            }
          : {}),
        ...(params.cancelled !== undefined
          ? { cancelled: Boolean(params.cancelled) }
          : {}),
      });
    case "cancelEnvoyHarnessTurn":
      return ns.cancelEnvoyHarnessTurn(
        typeof params.chatId === "string" ? params.chatId : undefined,
      );
    case "sendToBridge":
      return ns.sendToBridge(String(params.text ?? ""));
    case "getPairedDiagnostics":
      return ns.getPairedDiagnostics();
    case "saveSkillApiKeys":
      return ns.saveSkillApiKeys(params.keys as Record<string, string> ?? {});
    // OpenClaw extension/plugin management
    case "listOpenClawExtensionPlugins":
      return ns.listOpenClawExtensionPlugins();
    case "inspectOpenClawExtensionPlugin":
      return ns.inspectOpenClawExtensionPlugin(String(params.id ?? ""));
    case "enableOpenClawExtensionPlugin":
      return ns.enableOpenClawExtensionPlugin(String(params.id ?? ""));
    case "disableOpenClawExtensionPlugin":
      return ns.disableOpenClawExtensionPlugin(String(params.id ?? ""));
    case "installOpenClawExtensionPlugin":
      return ns.installOpenClawExtensionPlugin(String(params.spec ?? ""));
    case "uninstallOpenClawExtensionPlugin":
      return ns.uninstallOpenClawExtensionPlugin(String(params.id ?? ""));
    case "updateOpenClawExtensionPlugin":
      return ns.updateOpenClawExtensionPlugin(String(params.id ?? ""));
    case "homeclawCoreProxy":
      return ns.homeclawCoreProxy(params as unknown as HomeClawCoreProxyParams);
    // HomeClaw Core WebSocket tunnel methods — only available via direct WebSocket.
    // The relay bridge uses a libp2p request-response stream which cannot push
    // homeclawCoreWs:rx events back to the client, so these are:
    //   - wsOpen → returns an error telling the client to use direct WS
    //   - wsSend → returns an error (no tunnel)
    //   - wsClose → succeeds (no-op, tunnel never opened)
    case "homeClawCoreWsOpen":
    case "home_claw_core_ws_open":
      return { ok: false, error: "Core WebSocket tunnel requires direct WebSocket connection to home node" };
    case "homeClawCoreWsSend":
    case "home_claw_core_ws_send":
      return { ok: false, error: "no active Core WebSocket tunnel (connect directly to home node)" };
    case "homeClawCoreWsClose":
    case "home_claw_core_ws_close":
      return { ok: true };
    // Phase 44C — Knowledge Base Plugins
    case "listKbPlugins":
      return ns.listKbPlugins({
        activeOnly: params.activeOnly as boolean | undefined,
      });
    case "activateKbPlugin":
      return ns.activateKbPlugin({
        pluginId: String(params.pluginId ?? ""),
        config: params.config as Record<string, unknown> | undefined,
      });
    case "deactivateKbPlugin":
      return ns.deactivateKbPlugin({
        pluginId: String(params.pluginId ?? ""),
      });
    case "getKbPluginConfig":
      return ns.getKbPluginConfig(String(params.pluginId ?? ""));
    case "updateKbPluginConfig":
      return ns.updateKbPluginConfig({
        pluginId: String(params.pluginId ?? ""),
        config: params.config as Record<string, unknown>,
      });
    default:
      throw new Error(`Unknown method: ${method}`);
  }
}
