import type { NodeService, NodeServiceEvents, WebSearchSettingsOptions } from "@envoymesh/api";
import type { NodeServiceClient } from "../hooks/useNodeService.js";

type EventHandler = (data: unknown) => void;

/**
 * In-process NodeServiceClient that calls NodeService methods directly.
 * No WebSocket, no JSON-RPC serialization — just JS function calls.
 *
 * Used by the Capacitor mobile app where the Social UI and node runtime
 * share a single WebView JavaScript thread.
 */
export class DirectCallClient implements NodeServiceClient {
  private readonly _ns: NodeService;
  private _connected = false;
  private _ready = false;

  /** Active unsubscribers keyed by event name */
  private readonly _cleanups = new Map<keyof NodeServiceEvents, () => void>();

  constructor(nodeService: NodeService) {
    this._ns = nodeService;
  }

  // -----------------------------------------------------------------------
  // Connection (in-process — always "connected" once the node is running)
  // -----------------------------------------------------------------------

  get isConnected(): boolean {
    return this._connected;
  }

  get isReady(): boolean {
    return this._ready;
  }

  get reconnectAttempts(): number {
    return 0; // No reconnection needed in-process
  }

  async connect(): Promise<void> {
    this._connected = true;
    this._ready = true;
  }

  disconnect(): void {
    this._connected = false;
    this._ready = false;
    // Clean up all event subscriptions
    for (const cleanup of this._cleanups.values()) {
      cleanup();
    }
    this._cleanups.clear();
  }

  async reconnect(): Promise<void> {
    this.disconnect();
    await this.connect();
  }

  // -----------------------------------------------------------------------
  // Identity
  // -----------------------------------------------------------------------

  async getProfile() {
    return this._ns.getProfile();
  }

  async getOwnerDidPresentation() {
    return this._ns.getOwnerDidPresentation();
  }

  async resolveDidImport(input: string) {
    return this._ns.resolveDidImport(input);
  }

  async cacheDidContactKey(params: { ownerId: string; publicKeyPem: string }) {
    return this._ns.cacheDidContactKey(params);
  }

  async getPeerReputationSummary(peerOwnerId: string) {
    return this._ns.getPeerReputationSummary(peerOwnerId);
  }

  async getHumanProfile() {
    return this._ns.getHumanProfile();
  }

  async updateHumanProfile(input: Parameters<NodeService["updateHumanProfile"]>[0]) {
    return this._ns.updateHumanProfile(input);
  }

  async setPublicProfileThumbnail(params: Parameters<NodeService["setPublicProfileThumbnail"]>[0]) {
    return this._ns.setPublicProfileThumbnail(params);
  }

  async upsertProfileGalleryPhoto(params: Parameters<NodeService["upsertProfileGalleryPhoto"]>[0]) {
    return this._ns.upsertProfileGalleryPhoto(params);
  }

  async removeProfileGalleryPhoto(params: Parameters<NodeService["removeProfileGalleryPhoto"]>[0]) {
    return this._ns.removeProfileGalleryPhoto(params);
  }

  async updateProfileGalleryPhotoVisibility(
    params: Parameters<NodeService["updateProfileGalleryPhotoVisibility"]>[0],
  ) {
    return this._ns.updateProfileGalleryPhotoVisibility(params);
  }

  async getPeerProfile(ownerId: string) {
    return this._ns.getPeerProfile(ownerId);
  }

  async listPeerProfiles() {
    return this._ns.listPeerProfiles();
  }

  async requestPeerProfile(ownerId: string) {
    return this._ns.requestPeerProfile(ownerId);
  }

  async syncProfileToBonds() {
    return this._ns.syncProfileToBonds();
  }

  async refreshBondPeerProfiles() {
    return this._ns.refreshBondPeerProfiles();
  }

  async getAgentIdentity() {
    return this._ns.getAgentIdentity();
  }

  async updateAgentIdentity(content: string) {
    return this._ns.updateAgentIdentity(content);
  }

  // -----------------------------------------------------------------------
  // Bond Management
  // -----------------------------------------------------------------------

  async sendHello(
    targetOwnerId: string,
    profile: Parameters<NodeService["sendHello"]>[1],
    message: string,
    options?: Parameters<NodeService["sendHello"]>[3],
  ) {
    if (options !== undefined) {
      return this._ns.sendHello(targetOwnerId, profile, message, options);
    }
    return this._ns.sendHello(targetOwnerId, profile, message);
  }

  async listPendingSocialIntroProposals() {
    return this._ns.listPendingSocialIntroProposals();
  }

  async approveSocialIntroCommitment(messageId: string) {
    return this._ns.approveSocialIntroCommitment(messageId);
  }

  async declineSocialIntroProposal(messageId: string) {
    return this._ns.declineSocialIntroProposal(messageId);
  }

  async acceptHello(messageId: string) {
    return this._ns.acceptHello(messageId);
  }

  async declineHello(messageId: string, reason?: string) {
    return this._ns.declineHello(messageId, reason);
  }

  async blockPeer(peerOwnerId: string) {
    return this._ns.blockPeer(peerOwnerId);
  }
  async unblockPeer(peerOwnerId: string) {
    return this._ns.unblockPeer(peerOwnerId);
  }

  async revokeBond(peerOwnerId: string) {
    return this._ns.revokeBond(peerOwnerId);
  }

  async getBonds() {
    return this._ns.getBonds();
  }

  // Phase 38/42 — Voice/Video Calls
  async sendCallInvite(
    targetOwnerId: string,
    sdpOffer: string,
    iceServers?: { urls: string; username?: string; credential?: string }[],
    callType?: import("@envoymesh/api").CallMediaType,
  ): Promise<string | null> {
    return this._ns.sendCallInvite(targetOwnerId, sdpOffer, iceServers, callType);
  }

  async sendCallReinvite(
    callId: string,
    sdpOffer: string,
    iceServers?: { urls: string; username?: string; credential?: string }[],
    reason?: "path1_timeout" | "path1_failed",
  ): Promise<boolean> {
    return this._ns.sendCallReinvite(callId, sdpOffer, iceServers, reason);
  }

  async acceptCallInvite(
    callId: string,
    sdpAnswer: string,
    iceServers?: { urls: string; username?: string; credential?: string }[],
  ): Promise<boolean> {
    return this._ns.acceptCallInvite(callId, sdpAnswer, iceServers);
  }

  async declineCallInvite(callId: string, reason: string): Promise<boolean> {
    return this._ns.declineCallInvite(callId, reason);
  }

  async endCall(callId: string): Promise<boolean> {
    return this._ns.endCall(callId);
  }

  async setCallMuted(callId: string, muted: boolean): Promise<boolean> {
    return this._ns.setCallMuted(callId, muted);
  }

  async sendIceCandidate(
    callId: string,
    candidate: {
      candidate: string;
      sdpMid: string | null;
      sdpMLineIndex: number | null;
      usernameFragment?: string | null;
    },
  ): Promise<boolean> {
    return this._ns.sendIceCandidate(callId, candidate);
  }

  // Phase 31I — Push Notifications
  registerPushToken(params: {
    platform: string;
    token: string;
    ownerId: string;
    deviceId?: string;
    /** Phase 42I — "alert" (default) or "voip" (iOS CallKit). */
    tokenType?: "alert" | "voip";
  }): void {
    return this._ns.registerPushToken(params);
  }

  unregisterPushToken(deviceId: string): boolean {
    return this._ns.unregisterPushToken(deviceId);
  }

  // ----- Phase 40: Agent Network Collaboration Layer (chains) -----
  chainPlan(params: Parameters<NodeService["chainPlan"]>[0]): ReturnType<NodeService["chainPlan"]> {
    return this._ns.chainPlan(params);
  }
  chainLaunch(params: Parameters<NodeService["chainLaunch"]>[0]): ReturnType<NodeService["chainLaunch"]> {
    return this._ns.chainLaunch(params);
  }
  chainGetState(params: Parameters<NodeService["chainGetState"]>[0]): ReturnType<NodeService["chainGetState"]> {
    return this._ns.chainGetState(params);
  }
  chainGetStepProvenance(
    params: Parameters<NodeService["chainGetStepProvenance"]>[0],
  ): ReturnType<NodeService["chainGetStepProvenance"]> {
    return this._ns.chainGetStepProvenance(params);
  }
  chainListActive(params?: Parameters<NodeService["chainListActive"]>[0]): ReturnType<NodeService["chainListActive"]> {
    return this._ns.chainListActive(params ?? {});
  }
  chainCancel(params: Parameters<NodeService["chainCancel"]>[0]): ReturnType<NodeService["chainCancel"]> {
    return this._ns.chainCancel(params);
  }
  chainReclaimAssigner(
    params: Parameters<NonNullable<NodeService["chainReclaimAssigner"]>>[0],
  ): ReturnType<NonNullable<NodeService["chainReclaimAssigner"]>> {
    if (typeof this._ns.chainReclaimAssigner !== "function") {
      return Promise.resolve({
        ok: false,
        chainId: params.chainId,
        reason: "unsupported",
      });
    }
    return this._ns.chainReclaimAssigner(params);
  }
  chainCancelDelegated(
    params: Parameters<NonNullable<NodeService["chainCancelDelegated"]>>[0],
  ): ReturnType<NonNullable<NodeService["chainCancelDelegated"]>> {
    if (typeof this._ns.chainCancelDelegated !== "function") {
      return Promise.resolve({
        ok: false,
        chainId: params.chainId,
        reason: "unsupported",
      });
    }
    return this._ns.chainCancelDelegated(params);
  }
  chainReassignSubtask(
    params: Parameters<NonNullable<NodeService["chainReassignSubtask"]>>[0],
  ): ReturnType<NonNullable<NodeService["chainReassignSubtask"]>> {
    if (typeof this._ns.chainReassignSubtask !== "function") {
      return Promise.resolve({
        ok: false,
        chainId: params.chainId,
        subtaskId: params.subtaskId,
        error: "unsupported",
      });
    }
    return this._ns.chainReassignSubtask(params);
  }
  chainRetryInputDelivery(
    params: Parameters<NonNullable<NodeService["chainRetryInputDelivery"]>>[0],
  ): ReturnType<NonNullable<NodeService["chainRetryInputDelivery"]>> {
    if (typeof this._ns.chainRetryInputDelivery !== "function") {
      return Promise.resolve({
        ok: false,
        chainId: params.chainId,
        retried: 0,
        verified: 0,
        failed: 0,
        error: "unsupported",
      });
    }
    return this._ns.chainRetryInputDelivery(params);
  }
  chainListReports(params?: Parameters<NodeService["chainListReports"]>[0]): ReturnType<NodeService["chainListReports"]> {
    return this._ns.chainListReports(params ?? {});
  }
  chainGetReport(params: Parameters<NodeService["chainGetReport"]>[0]): ReturnType<NodeService["chainGetReport"]> {
    return this._ns.chainGetReport(params);
  }
  chainPinReport(params: Parameters<NodeService["chainPinReport"]>[0]): ReturnType<NodeService["chainPinReport"]> {
    return this._ns.chainPinReport(params);
  }
  chainDeleteReport(params: Parameters<NodeService["chainDeleteReport"]>[0]): ReturnType<NodeService["chainDeleteReport"]> {
    return this._ns.chainDeleteReport(params);
  }
  chainSetBidStrategy(params: Parameters<NodeService["chainSetBidStrategy"]>[0]): ReturnType<NodeService["chainSetBidStrategy"]> {
    return this._ns.chainSetBidStrategy(params);
  }
  chainGetBidStrategy(params: Parameters<NodeService["chainGetBidStrategy"]>[0]): ReturnType<NodeService["chainGetBidStrategy"]> {
    return this._ns.chainGetBidStrategy(params);
  }
  chainEvaluateBids(params: Parameters<NodeService["chainEvaluateBids"]>[0]): ReturnType<NodeService["chainEvaluateBids"]> {
    return this._ns.chainEvaluateBids(params);
  }
  chainCounterBid(params: Parameters<NodeService["chainCounterBid"]>[0]): ReturnType<NodeService["chainCounterBid"]> {
    return this._ns.chainCounterBid(params);
  }
  chainRebalance(params: Parameters<NodeService["chainRebalance"]>[0]): ReturnType<NodeService["chainRebalance"]> {
    return this._ns.chainRebalance(params);
  }
  chainGetDefaults(params: Parameters<NodeService["chainGetDefaults"]>[0]): ReturnType<NodeService["chainGetDefaults"]> {
    return this._ns.chainGetDefaults(params);
  }
  chainSetDefaults(params: Parameters<NodeService["chainSetDefaults"]>[0]): ReturnType<NodeService["chainSetDefaults"]> {
    return this._ns.chainSetDefaults(params);
  }
  chainPreviewGoal(params: Parameters<NodeService["chainPreviewGoal"]>[0]): ReturnType<NodeService["chainPreviewGoal"]> {
    return this._ns.chainPreviewGoal(params);
  }
  agentNetworkDiagnosticsSnapshot(): ReturnType<NodeService["agentNetworkDiagnosticsSnapshot"]> {
    return this._ns.agentNetworkDiagnosticsSnapshot();
  }
  agentNetworkSimulate(
    params: Parameters<NodeService["agentNetworkSimulate"]>[0],
  ): ReturnType<NodeService["agentNetworkSimulate"]> {
    return this._ns.agentNetworkSimulate(params);
  }
  agentNetworkExportDiagnostics(
    params: Parameters<NodeService["agentNetworkExportDiagnostics"]>[0],
  ): ReturnType<NodeService["agentNetworkExportDiagnostics"]> {
    return this._ns.agentNetworkExportDiagnostics(params);
  }
  chainStartFromGoal(params: Parameters<NodeService["chainStartFromGoal"]>[0]): ReturnType<NodeService["chainStartFromGoal"]> {
    return this._ns.chainStartFromGoal(params);
  }
  chainProbeReachability(params: Parameters<NodeService["chainProbeReachability"]>[0]): ReturnType<NodeService["chainProbeReachability"]> {
    return this._ns.chainProbeReachability(params);
  }
  chainResolveIteration(params: Parameters<NodeService["chainResolveIteration"]>[0]): ReturnType<NodeService["chainResolveIteration"]> {
    return this._ns.chainResolveIteration(params);
  }
  chainResolveSpeculation(params: Parameters<NodeService["chainResolveSpeculation"]>[0]): ReturnType<NodeService["chainResolveSpeculation"]> {
    return this._ns.chainResolveSpeculation(params);
  }
  chainExportCosts(params: Parameters<NodeService["chainExportCosts"]>[0]): ReturnType<NodeService["chainExportCosts"]> {
    return this._ns.chainExportCosts(params);
  }
  chainListRecipes(params?: Parameters<NodeService["chainListRecipes"]>[0]): ReturnType<NodeService["chainListRecipes"]> {
    return this._ns.chainListRecipes(params);
  }
  chainSaveRecipe(params: Parameters<NodeService["chainSaveRecipe"]>[0]): ReturnType<NodeService["chainSaveRecipe"]> {
    return this._ns.chainSaveRecipe(params);
  }
  chainDeleteRecipe(params: Parameters<NodeService["chainDeleteRecipe"]>[0]): ReturnType<NodeService["chainDeleteRecipe"]> {
    return this._ns.chainDeleteRecipe(params);
  }

  // -----------------------------------------------------------------------
  // Messaging
  // -----------------------------------------------------------------------

  async sendChat(
    targetOwnerId: string,
    text: string,
    attachments?: Parameters<NodeService["sendChat"]>[2],
    listingId?: string,
  ) {
    return this._ns.sendChat(targetOwnerId, text, attachments as any, listingId);
  }

  async sendAgentChat(targetOwnerId: string, text: string) {
    return this._ns.sendAgentChat(targetOwnerId, text);
  }

  async sendChatAttachment(params: Parameters<NodeService["sendChatAttachment"]>[0]) {
    return this._ns.sendChatAttachment(params);
  }

  async readLibraryItemContent(params: Parameters<NodeService["readLibraryItemContent"]>[0]) {
    return this._ns.readLibraryItemContent(params);
  }

  async readFamilyAttachment(params: Parameters<NodeService["readFamilyAttachment"]>[0]) {
    return this._ns.readFamilyAttachment(params);
  }

  async uploadFamilyAttachment(params: Parameters<NodeService["uploadFamilyAttachment"]>[0]) {
    return this._ns.uploadFamilyAttachment(params);
  }

  // Phase 45 — Web Content Browsing. Pulls raw content by URL path from
  // a bonded contact's published web directory. Used by the Browser view.
  // See docs/web-content-browsing-design.md §4.6.
  async libraryRead(params: Parameters<NodeService["libraryRead"]>[0]) {
    return this._ns.libraryRead(params);
  }

  async publishWebContentEntry(params: Parameters<NodeService["publishWebContentEntry"]>[0]) {
    return this._ns.publishWebContentEntry(params);
  }

  async ensureDefaultWebSite() {
    return this._ns.ensureDefaultWebSite();
  }

  async listWebContentSections() {
    return this._ns.listWebContentSections();
  }

  async listFeedPosts() {
    return this._ns.listFeedPosts();
  }

  async listFeedTimeline(params?: Parameters<NodeService["listFeedTimeline"]>[0]) {
    return this._ns.listFeedTimeline(params);
  }

  async listBlogPosts() {
    return this._ns.listBlogPosts();
  }

  async deleteWebContentEntry(params: Parameters<NodeService["deleteWebContentEntry"]>[0]) {
    return this._ns.deleteWebContentEntry(params);
  }

  async listFeedNotifications() {
    return this._ns.listFeedNotifications();
  }

  async dismissFeedNotification(id: string) {
    return this._ns.dismissFeedNotification(id);
  }

  async dismissAllFeedNotifications() {
    return this._ns.dismissAllFeedNotifications();
  }

  async listContentEngageNotifications() {
    return this._ns.listContentEngageNotifications();
  }

  async dismissContentEngageNotifications(
    params?: Parameters<NodeService["dismissContentEngageNotifications"]>[0],
  ) {
    return this._ns.dismissContentEngageNotifications(params);
  }

  async getContentEngagement(params: Parameters<NodeService["getContentEngagement"]>[0]) {
    return this._ns.getContentEngagement(params);
  }

  async toggleContentStar(params: Parameters<NodeService["toggleContentStar"]>[0]) {
    return this._ns.toggleContentStar(params);
  }

  async addContentComment(params: Parameters<NodeService["addContentComment"]>[0]) {
    return this._ns.addContentComment(params);
  }

  async removeContentComment(params: Parameters<NodeService["removeContentComment"]>[0]) {
    return this._ns.removeContentComment(params);
  }

  async listChatHistory(peerOwnerId: string, limit?: number) {
    return this._ns.listChatHistory(peerOwnerId, limit);
  }

  async listChatRooms() {
    return this._ns.listChatRooms();
  }

  async createChatRoom(title: string, memberOwnerIds: string[]) {
    return this._ns.createChatRoom(title, memberOwnerIds);
  }

  async inviteToChatRoom(roomId: string, memberOwnerIds: string[]) {
    return this._ns.inviteToChatRoom(roomId, memberOwnerIds);
  }

  async leaveChatRoom(roomId: string) {
    return this._ns.leaveChatRoom(roomId);
  }

  async removeMembersFromChatRoom(roomId: string, memberOwnerIds: string[]) {
    return this._ns.removeMembersFromChatRoom(roomId, memberOwnerIds);
  }

  async renameChatRoom(roomId: string, title: string) {
    return this._ns.renameChatRoom(roomId, title);
  }

  async dismissChatRoom(roomId: string) {
    return this._ns.dismissChatRoom(roomId);
  }

  async sendChatRoomMessage(roomId: string, text: string) {
    return this._ns.sendChatRoomMessage(roomId, text);
  }

  async sendChatRoomAttachment(params: Parameters<NodeService["sendChatRoomAttachment"]>[0]) {
    return this._ns.sendChatRoomAttachment(params);
  }

  async listAgentActivity(params?: Parameters<NodeService["listAgentActivity"]>[0]) {
    return this._ns.listAgentActivity(params);
  }

  async getAutonomyDigest(period?: Parameters<NodeService["getAutonomyDigest"]>[0]) {
    return this._ns.getAutonomyDigest(period);
  }

  async listSocialProxySessions() {
    return this._ns.listSocialProxySessions();
  }

  async listCommerceReceipts(params?: Parameters<NodeService["listCommerceReceipts"]>[0]) {
    return this._ns.listCommerceReceipts(params);
  }

  async recordCommerceReceipt(params: Parameters<NodeService["recordCommerceReceipt"]>[0]) {
    return this._ns.recordCommerceReceipt(params);
  }

  async listAuditEvents(params?: Parameters<NodeService["listAuditEvents"]>[0]) {
    return this._ns.listAuditEvents(params);
  }

  async listTaskJournalEntries(params?: Parameters<NodeService["listTaskJournalEntries"]>[0]) {
    return this._ns.listTaskJournalEntries(params);
  }

  async getCostSummary(params?: Parameters<NodeService["getCostSummary"]>[0]) {
    return this._ns.getCostSummary(params);
  }

  async runCostRollupRetention() {
    return this._ns.runCostRollupRetention();
  }

  async listAgentCards() {
    return this._ns.listAgentCards();
  }

  async getLocalAgentNetworkWorkerCard() {
    return this._ns.getLocalAgentNetworkWorkerCard();
  }

  async getAgentCard(ownerId: string) {
    return this._ns.getAgentCard(ownerId);
  }

  async requestAgentCard(targetOwnerId: string) {
    return this._ns.requestAgentCard(targetOwnerId);
  }

  async refreshAgentNetworkWorkers() {
    return this._ns.refreshAgentNetworkWorkers();
  }

  async ensureFleetWorkersJoinAndLease(
    params?: import("@envoymesh/api").EnsureFleetWorkersParams,
  ) {
    return this._ns.ensureFleetWorkersJoinAndLease(params);
  }

  async getTaskResult(taskId: string) {
    return this._ns.getTaskResult(taskId);
  }

  async listPendingApprovals() {
    return this._ns.listPendingApprovals();
  }

  async approvePendingApproval(itemId: string, notes?: string) {
    return this._ns.approvePendingApproval(itemId, notes);
  }

  async rejectPendingApproval(itemId: string, notes?: string) {
    return this._ns.rejectPendingApproval(itemId, notes);
  }

  async deleteChatMessage(peerOwnerId: string, messageId: string) {
    return this._ns.deleteChatMessage(peerOwnerId, messageId);
  }

  async clearChatHistory(peerOwnerId: string) {
    return this._ns.clearChatHistory(peerOwnerId);
  }

  async getChatDrafts(threadPeerOwnerId?: string) {
    return this._ns.getChatDrafts(threadPeerOwnerId);
  }

  async deleteChatDraft(draftId: string) {
    return this._ns.deleteChatDraft(draftId);
  }

  // -----------------------------------------------------------------------
  // Search
  // -----------------------------------------------------------------------

  async searchPeers(query: Parameters<NodeService["searchPeers"]>[0]) {
    return this._ns.searchPeers(query);
  }

  async getNearbyDiscoveredPeers() {
    return this._ns.getNearbyDiscoveredPeers();
  }

  async refreshNearbyDiscovery() {
    return this._ns.refreshNearbyDiscovery();
  }

  async runCapabilityDiscovery(params?: Parameters<NodeService["runCapabilityDiscovery"]>[0]) {
    return this._ns.runCapabilityDiscovery(params);
  }

  async advertiseTopic(topic: string) {
    return this._ns.advertiseTopic(topic);
  }

  async stopAdvertiseTopic(topic: string) {
    return this._ns.stopAdvertiseTopic(topic);
  }

  // -----------------------------------------------------------------------
  // Connection Status
  // -----------------------------------------------------------------------

  async getConnectionStatus() {
    return this._ns.getConnectionStatus();
  }

  async getPeerConnectionInfo(peerOwnerId: string) {
    return this._ns.getPeerConnectionInfo(peerOwnerId);
  }

  async warmContactConnection(
    peerOwnerId: string,
    options?: { redial?: boolean; verifyOnly?: boolean; upgradeRelayToDirect?: boolean; keepAlive?: boolean; verifyConnection?: boolean },
  ) {
    return this._ns.warmContactConnection(peerOwnerId, options);
  }

  async getChatDiagnostics(peerOwnerId?: string) {
    return this._ns.getChatDiagnostics(peerOwnerId);
  }

  async getConnectivityDiagnostics() {
    return this._ns.getConnectivityDiagnostics();
  }

  async getCircuitReservationStatus() {
    return this._ns.getCircuitReservationStatus();
  }
  async getDiscoveryStatus() {
    return this._ns.getDiscoveryStatus();
  }

  async discoverCapabilityTopic(params: Parameters<NodeService["discoverCapabilityTopic"]>[0]) {
    return this._ns.discoverCapabilityTopic(params);
  }

  async getMorningReport(params?: Parameters<NodeService["getMorningReport"]>[0]) {
    return this._ns.getMorningReport(params);
  }

  async requestMultiHopDiscovery(params: Parameters<NodeService["requestMultiHopDiscovery"]>[0]) {
    return this._ns.requestMultiHopDiscovery(params);
  }

  async getMultiHopDiscoverySession(correlationId: string) {
    return this._ns.getMultiHopDiscoverySession(correlationId);
  }

  async sendSyncStateUpdate(params: Parameters<NodeService["sendSyncStateUpdate"]>[0]) {
    return this._ns.sendSyncStateUpdate(params);
  }

  // -----------------------------------------------------------------------
  // Agent Bridge
  // -----------------------------------------------------------------------

  async getBridgeStatus() {
    return this._ns.getBridgeStatus();
  }

  // Phase 38 — Voice/Video Calls
  getActiveCall() {
    return this._ns.getActiveCall();
  }

  onCallEvent(handler: (event: import("@envoymesh/api").CallEvent) => void): () => void {
    return this._ns.onCallEvent(handler);
  }

  async getOpenClawStatus() {
    return this._ns.getOpenClawStatus();
  }

  async probeExtAgent(params?: import("@envoymesh/api").ProbeExtAgentParams) {
    return this._ns.probeExtAgent(params);
  }

  async askExtAgent(params: import("@envoymesh/api").AskExtAgentParams) {
    return this._ns.askExtAgent(params);
  }

  async askCodingHarness(
    params: import("@envoymesh/api").AskCodingHarnessParams,
  ) {
    return this._ns.askCodingHarness(params);
  }

  async setCodingHarnessRuntime(
    params: import("@envoymesh/api").SetCodingHarnessRuntimeParams,
  ) {
    return this._ns.setCodingHarnessRuntime(params);
  }

  async clearCodingHarnessRuntime(
    params: import("@envoymesh/api").ClearCodingHarnessRuntimeParams,
  ) {
    return this._ns.clearCodingHarnessRuntime(params);
  }

  async getExtAgentCommandCatalog(
    params?: import("@envoymesh/api").GetExtAgentCommandCatalogParams,
  ) {
    return this._ns.getExtAgentCommandCatalog(params);
  }

  async setExtAgentSessionModel(
    params: import("@envoymesh/api").SetExtAgentSessionModelParams,
  ) {
    return this._ns.setExtAgentSessionModel(params);
  }

  async getHomeFsInfo() {
    return this._ns.getHomeFsInfo();
  }

  async listHomeFsEntries(
    params?: import("@envoymesh/api").ListHomeFsEntriesParams,
  ) {
    return this._ns.listHomeFsEntries(params);
  }

  async discoverObsidianVaults() {
    return this._ns.discoverObsidianVaults();
  }

  async openDesktopApp(params: import("@envoymesh/api").OpenDesktopAppParams) {
    return this._ns.openDesktopApp(params);
  }

  async getExtAgentProjectPath(
    params?: import("@envoymesh/api").GetExtAgentProjectPathParams,
  ) {
    return this._ns.getExtAgentProjectPath(params);
  }

  async setExtAgentProjectPath(
    params: import("@envoymesh/api").SetExtAgentProjectPathParams,
  ) {
    return this._ns.setExtAgentProjectPath(params);
  }

  async previewHomeFsFile(
    params: import("@envoymesh/api").PreviewHomeFsFileParams,
  ) {
    return this._ns.previewHomeFsFile(params);
  }

  async runMmxMediaCommand(
    params: import("@envoymesh/api").RunMmxMediaCommandParams,
  ) {
    return this._ns.runMmxMediaCommand(params);
  }

  async revealHomeFsPath(
    params: import("@envoymesh/api").RevealHomeFsPathParams,
  ) {
    return this._ns.revealHomeFsPath(params);
  }

  async uploadEnvoyAttachment(
    params: import("@envoymesh/api").UploadEnvoyAttachmentParams,
  ) {
    return this._ns.uploadEnvoyAttachment(params);
  }

  async buildAgentAttachmentContext(
    params: import("@envoymesh/api").BuildAgentAttachmentContextParams,
  ) {
    return this._ns.buildAgentAttachmentContext(params);
  }

  async getEnvoyAiCommandCatalog() {
    return this._ns.getEnvoyAiCommandCatalog();
  }

  async restartOpenClaw() {
    return this._ns.restartOpenClaw();
  }

  // Phase 49 — Pi (built-in local coding agent). Mobile proxies to home node.
  async getPiStatus() {
    return this._ns.getPiStatus();
  }

  async restartPi() {
    return this._ns.restartPi();
  }

  async getContextMemoryStatus() {
    return this._ns.getContextMemoryStatus();
  }

  async listContextMemoryFacts() {
    return this._ns.listContextMemoryFacts();
  }

  async forgetContextMemoryFact(id: string) {
    return this._ns.forgetContextMemoryFact(id);
  }

  async pinContextMemoryFact(id: string, pinned: boolean) {
    return this._ns.pinContextMemoryFact(id, pinned);
  }

  async retryContextMemoryInstall() {
    return this._ns.retryContextMemoryInstall();
  }

  async getEnvoyLocalStatus() {
    return this._ns.getEnvoyLocalStatus();
  }

  async getEnvoyLocalEmbedStatus() {
    return this._ns.getEnvoyLocalEmbedStatus();
  }

  async getEnvoyLocalStrataStatus() {
    return this._ns.getEnvoyLocalStrataStatus();
  }

  async listEnvoyLocalStrataCatalog() {
    return this._ns.listEnvoyLocalStrataCatalog();
  }

  async installEnvoyLocalStrata() {
    return this._ns.installEnvoyLocalStrata();
  }

  async cancelEnvoyLocalStrataInstall() {
    return this._ns.cancelEnvoyLocalStrataInstall();
  }

  async downloadEnvoyLocalStrataModel(
    params: import("@envoymesh/api").DownloadEnvoyLocalStrataModelParams,
  ) {
    return this._ns.downloadEnvoyLocalStrataModel(params);
  }

  async startEnvoyLocalStrata() {
    return this._ns.startEnvoyLocalStrata();
  }

  async stopEnvoyLocalStrata() {
    return this._ns.stopEnvoyLocalStrata();
  }

  async uninstallEnvoyLocalStrataModel(
    params: import("@envoymesh/api").UninstallEnvoyLocalStrataModelParams,
  ) {
    return this._ns.uninstallEnvoyLocalStrataModel(params);
  }

  async setEnvoyLocalStrataActiveModel(
    params: import("@envoymesh/api").SetEnvoyLocalStrataActiveModelParams,
  ) {
    return this._ns.setEnvoyLocalStrataActiveModel(params);
  }

  async cancelEnvoyLocalStrataDownload() {
    return this._ns.cancelEnvoyLocalStrataDownload();
  }

  async registerEnvoyLocalStrataProvider() {
    return this._ns.registerEnvoyLocalStrataProvider();
  }

  async setEnvoyLocalStrataDownloadRegion(
    params: import("@envoymesh/api").SetEnvoyLocalStrataDownloadRegionParams,
  ) {
    return this._ns.setEnvoyLocalStrataDownloadRegion(params);
  }

  async uninstallEnvoyLocalStrata(
    params?: import("@envoymesh/api").UninstallEnvoyLocalStrataParams,
  ) {
    return this._ns.uninstallEnvoyLocalStrata(params);
  }

  async checkEnvoyLocalStrataUpdate() {
    return this._ns.checkEnvoyLocalStrataUpdate();
  }

  async updateEnvoyLocalStrata() {
    return this._ns.updateEnvoyLocalStrata();
  }

  async enableEnvoyLocalEmbed(params?: import("@envoymesh/api").EnableEnvoyLocalEmbedParams) {
    return this._ns.enableEnvoyLocalEmbed(params);
  }

  async stopEnvoyLocalEmbed() {
    return this._ns.stopEnvoyLocalEmbed();
  }

  async disableEnvoyLocalEmbed() {
    return this._ns.disableEnvoyLocalEmbed();
  }

  async listEnvoyLocalInstalledEmbedModels() {
    return this._ns.listEnvoyLocalInstalledEmbedModels();
  }

  async setEnvoyLocalEmbedActiveModel(
    params: import("@envoymesh/api").SetEnvoyLocalEmbedActiveModelParams,
  ) {
    return this._ns.setEnvoyLocalEmbedActiveModel(params);
  }

  async enableEnvoyLocal(params?: import("@envoymesh/api").EnableEnvoyLocalParams) {
    return this._ns.enableEnvoyLocal(params);
  }

  async declineEnvoyLocalAutoProvision() {
    return this._ns.declineEnvoyLocalAutoProvision();
  }

  async disableEnvoyLocal() {
    return this._ns.disableEnvoyLocal();
  }

  async startEnvoyLocal() {
    return this._ns.startEnvoyLocal();
  }

  async stopEnvoyLocal() {
    return this._ns.stopEnvoyLocal();
  }

  async restartEnvoyLocal() {
    return this._ns.restartEnvoyLocal();
  }

  async cancelEnvoyLocalDownload() {
    return this._ns.cancelEnvoyLocalDownload();
  }

  async listEnvoyLocalInstalledModels() {
    return this._ns.listEnvoyLocalInstalledModels();
  }

  async searchEnvoyLocalModels(
    params?: import("@envoymesh/api").SearchEnvoyLocalModelsParams,
  ) {
    return this._ns.searchEnvoyLocalModels(params);
  }

  async downloadEnvoyLocalModel(
    params: import("@envoymesh/api").DownloadEnvoyLocalModelParams,
  ) {
    return this._ns.downloadEnvoyLocalModel(params);
  }

  async setEnvoyLocalDownloadRegion(
    params: import("@envoymesh/api").SetEnvoyLocalDownloadRegionParams,
  ) {
    return this._ns.setEnvoyLocalDownloadRegion(params);
  }

  async setEnvoyLocalActiveModel(
    params: import("@envoymesh/api").SetEnvoyLocalActiveModelParams,
  ) {
    return this._ns.setEnvoyLocalActiveModel(params);
  }

  async deleteEnvoyLocalModel(
    params: import("@envoymesh/api").DeleteEnvoyLocalModelParams,
  ) {
    return this._ns.deleteEnvoyLocalModel(params);
  }

  async updateEnvoyLocalServerParams(
    params: import("@envoymesh/api").UpdateEnvoyLocalServerParamsParams,
  ) {
    return this._ns.updateEnvoyLocalServerParams(params);
  }

  async resetEnvoyLocalServerParams() {
    return this._ns.resetEnvoyLocalServerParams();
  }

  async checkEnvoyLocalEngineUpdate() {
    return this._ns.checkEnvoyLocalEngineUpdate();
  }

  async updateEnvoyLocalEngine() {
    return this._ns.updateEnvoyLocalEngine();
  }

  async sendToPi(text: string, opts?: { sessionId?: string }) {
    return this._ns.sendToPi(text, opts);
  }

  async getEnvoyHarnessStatus() {
    return this._ns.getEnvoyHarnessStatus();
  }

  async askEnvoyHarness(text: string) {
    return this._ns.askEnvoyHarness(text);
  }

  async startEnvoyHarnessTurn(
    text: string,
    attachments?: import("@envoymesh/api").AgentAttachmentRef[],
    chatId?: string,
    collaborationMode?: "default" | "plan" | "review",
  ) {
    return this._ns.startEnvoyHarnessTurn(
      text,
      {
        ...(attachments && attachments.length > 0 ? { attachments } : {}),
        ...(chatId ? { chatId } : {}),
        ...(collaborationMode ? { collaborationMode } : {}),
      },
    );
  }

  async getEnvoyHarnessTurnStatus(chatId?: string) {
    return this._ns.getEnvoyHarnessTurnStatus(chatId);
  }

  async setEnvoyHarnessAutoRunPolicy(policy: string) {
    return this._ns.setEnvoyHarnessAutoRunPolicy(policy);
  }

  async setEnvoyHarnessDecision(input: {
    mode?: "off" | "shadow" | "enforce";
    backend?: "null" | "laya-http" | "jev" | "onnx";
    endpoint?: string;
  }) {
    if (!this._ns.setEnvoyHarnessDecision) {
      throw new Error("setEnvoyHarnessDecision not supported");
    }
    return this._ns.setEnvoyHarnessDecision(input);
  }

  async setEnvoyHarnessCollaborationMode(mode: string, chatId?: string) {
    return this._ns.setEnvoyHarnessCollaborationMode(mode, chatId);
  }

  async getEnvoyHarnessChatHistory(chatId?: string, sinceRevision?: number) {
    return this._ns.getEnvoyHarnessChatHistory(chatId, sinceRevision);
  }

  async listEnvoyHarnessChats() {
    return this._ns.listEnvoyHarnessChats();
  }

  async createEnvoyHarnessChat(opts: {
    cwd: string;
    title?: string;
    forceNew?: boolean;
    model?: string;
    endpoint?: string;
    apiKey?: string;
  }) {
    return this._ns.createEnvoyHarnessChat(opts);
  }

  async updateEnvoyHarnessChat(opts: {
    chatId: string;
    model?: string | null;
    endpoint?: string | null;
    apiKey?: string | null;
  }) {
    return this._ns.updateEnvoyHarnessChat(opts);
  }

  async createCodingReviewInvite(opts: {
    chatId: string;
    peerOwnerId: string;
    turnId?: string;
  }) {
    return this._ns.createCodingReviewInvite(opts);
  }

  async listEhMeshWorkItems() {
    return this._ns.listEhMeshWorkItems();
  }

  async enqueueEhMeshWorkItem(
    input: import("@envoymesh/api").EnqueueEhMeshWorkInput,
  ) {
    return this._ns.enqueueEhMeshWorkItem(input);
  }

  async dismissEhMeshWorkItem(id: string) {
    return this._ns.dismissEhMeshWorkItem(id);
  }

  async createEhMeshWorkInvite(opts: {
    prompt: string;
    cwd: string;
    peerOwnerId: string;
    chatId?: string;
    title?: string;
  }) {
    return this._ns.createEhMeshWorkInvite(opts);
  }

  async runEhMeshWorkItemNow(
    id: string,
    opts?: import("@envoymesh/api").RunEhMeshWorkItemOpts,
  ) {
    return this._ns.runEhMeshWorkItemNow(id, opts);
  }

  async listCodingHeartbeats() {
    return this._ns.listCodingHeartbeats();
  }

  async createCodingHeartbeat(
    input: import("@envoymesh/api").CreateCodingHeartbeatInput,
  ) {
    return this._ns.createCodingHeartbeat(input);
  }

  async updateCodingHeartbeat(
    input: import("@envoymesh/api").UpdateCodingHeartbeatInput,
  ) {
    return this._ns.updateCodingHeartbeat(input);
  }

  async deleteCodingHeartbeat(id: string) {
    return this._ns.deleteCodingHeartbeat(id);
  }

  async runCodingHeartbeatNow(id: string) {
    return this._ns.runCodingHeartbeatNow(id);
  }

  async listCodingSchedules() {
    return this._ns.listCodingSchedules();
  }

  async createCodingSchedule(
    input: import("@envoymesh/api").CreateCodingScheduleInput,
  ) {
    return this._ns.createCodingSchedule(input);
  }

  async updateCodingSchedule(
    input: import("@envoymesh/api").UpdateCodingScheduleInput,
  ) {
    return this._ns.updateCodingSchedule(input);
  }

  async deleteCodingSchedule(id: string) {
    return this._ns.deleteCodingSchedule(id);
  }

  async runCodingScheduleNow(id: string) {
    return this._ns.runCodingScheduleNow(id);
  }

  async openEnvoyHarnessChat(chatId: string) {
    return this._ns.openEnvoyHarnessChat(chatId);
  }

  async removeEnvoyHarnessChat(chatId: string) {
    return this._ns.removeEnvoyHarnessChat(chatId);
  }

  async deleteEnvoyHarnessChatTurn(opts: { turnId: string; chatId?: string }) {
    return this._ns.deleteEnvoyHarnessChatTurn(opts);
  }

  async getEnvoyHarnessTurnReview(turnId: string) {
    return this._ns.getEnvoyHarnessTurnReview(turnId);
  }

  async revertEnvoyHarnessTurn(turnId: string) {
    return this._ns.revertEnvoyHarnessTurn(turnId);
  }

  async acceptEnvoyHarnessTurnReview(turnId: string, paths?: readonly string[]) {
    return this._ns.acceptEnvoyHarnessTurnReview(turnId, paths);
  }

  async revertEnvoyHarnessTurnFiles(turnId: string, paths: readonly string[]) {
    return this._ns.revertEnvoyHarnessTurnFiles(turnId, paths);
  }

  async openEnvoyHarnessFile(params: { path: string; chatId?: string }) {
    return this._ns.openEnvoyHarnessFile(params);
  }

  async getEnvoyHarnessCommandCatalog() {
    return this._ns.getEnvoyHarnessCommandCatalog();
  }

  async recordEnvoyHarnessUxEvent(event: import("@envoymesh/api").EhUxTelemetryEvent) {
    return this._ns.recordEnvoyHarnessUxEvent(event);
  }

  async resetEnvoyHarnessChat(chatId?: string) {
    return this._ns.resetEnvoyHarnessChat(chatId);
  }

  async resumeEnvoyHarnessSession(opts: {
    sessionId: string;
    chatId?: string;
  }) {
    return this._ns.resumeEnvoyHarnessSession(opts);
  }

  async ehRespondToPermission(params: { requestId: string; allowed: boolean }) {
    return this._ns.ehRespondToPermission(params);
  }

  async codingRespondToPermission(params: { requestId: string; allowed: boolean }) {
    return this._ns.codingRespondToPermission(params);
  }

  async codingRespondToUserQuestion(
    params: import("@envoymesh/api").CodingRespondToUserQuestionParams,
  ) {
    return this._ns.codingRespondToUserQuestion(params);
  }

  async cancelEnvoyHarnessTurn(chatId?: string) {
    return this._ns.cancelEnvoyHarnessTurn(chatId);
  }

  async listEnvoyHarnessPeers() {
    return this._ns.listEnvoyHarnessPeers();
  }

  async setEnvoyHarnessProjectPath(path: string) {
    return this._ns.setEnvoyHarnessProjectPath(path);
  }

  async invokeEnvoyHarnessEhui(
    request: import("@envoymesh/api").EhuiInvokeRequest,
  ) {
    return this._ns.invokeEnvoyHarnessEhui(request);
  }

  async ensureEnvoyTerminalSession(
    params?: import("@envoymesh/api").EnsureEnvoyTerminalParams,
  ) {
    return this._ns.ensureEnvoyTerminalSession(params);
  }

  async ensurePiTerminalSession(
    params?: import("@envoymesh/api").EnsurePiTerminalParams,
  ) {
    return this._ns.ensurePiTerminalSession(params);
  }

  async piRespondToProposal(params: { uiRequestId: string; confirmed: boolean }) {
    return this._ns.piRespondToProposal(params);
  }

  async ehRespondToUserQuestion(
    params: import("@envoymesh/api").EhRespondToUserQuestionParams,
  ) {
    return this._ns.ehRespondToUserQuestion(params);
  }

  async getOpenClawPlugins() { return this._ns.getOpenClawPlugins(); }
  async searchOpenClawPlugins(query: string) { return this._ns.searchOpenClawPlugins(query); }
  async getTrendingOpenClawPlugins() { return this._ns.getTrendingOpenClawPlugins(); }
  async installOpenClawPlugin(name: string) { return this._ns.installOpenClawPlugin(name); }
  async uninstallOpenClawPlugin(name: string) { return this._ns.uninstallOpenClawPlugin(name); }
  async saveClawhubToken(token: string) { return this._ns.saveClawhubToken(token); }
  async saveSkillApiKeys(keys: Record<string, string>) { return this._ns.saveSkillApiKeys(keys); }
  async saveWebSearchEnabled(enabled: boolean, options?: WebSearchSettingsOptions) { return this._ns.saveWebSearchEnabled(enabled, options); }
  async sendToOpenClaw(text: string) { return this._ns.sendToOpenClaw(text); }
  async sendToAiBot(botId: string, text: string) { return this._ns.sendToAiBot(botId, text); }
  async getPairedDiagnostics() { return this._ns.getPairedDiagnostics(); }

  async getPairingPayload() {
    return this._ns.getPairingPayload();
  }

  async createWanJoinInvite(params?: Parameters<NodeService["createWanJoinInvite"]>[0]) {
    return this._ns.createWanJoinInvite(params);
  }

  async applyWanJoinInvite(token: string) {
    return this._ns.applyWanJoinInvite(token);
  }

  async createCompanyInvite(
    params?: Parameters<NodeService["createCompanyInvite"]>[0],
  ) {
    return this._ns.createCompanyInvite(params);
  }

  async listCompanyInvites() {
    return this._ns.listCompanyInvites();
  }

  async revokeCompanyInvite(inviteId: string) {
    return this._ns.revokeCompanyInvite(inviteId);
  }

  async redeemCompanyInvite(params: import("@envoymesh/api").RedeemCompanyInviteParams) {
    return this._ns.redeemCompanyInvite(params);
  }

  async listFamilyProfiles() {
    return this._ns.listFamilyProfiles();
  }

  async createFamilyProfile(
    params: Parameters<NodeService["createFamilyProfile"]>[0],
  ) {
    return this._ns.createFamilyProfile(params);
  }

  async updateFamilyProfile(
    params: Parameters<NodeService["updateFamilyProfile"]>[0],
  ) {
    return this._ns.updateFamilyProfile(params);
  }

  async deleteFamilyProfile(id: string) {
    return this._ns.deleteFamilyProfile(id);
  }

  async wipeFamilyProfile(id: string) {
    return this._ns.wipeFamilyProfile(id);
  }

  async generateFamilyInviteToken(
    params?: Parameters<NodeService["generateFamilyInviteToken"]>[0],
  ) {
    return this._ns.generateFamilyInviteToken(params);
  }

  async sendFamilyMessage(
    params: Parameters<NodeService["sendFamilyMessage"]>[0],
  ) {
    return this._ns.sendFamilyMessage(params);
  }

  async listFamilyRooms() {
    return this._ns.listFamilyRooms();
  }

  async createFamilyRoom(
    params: Parameters<NodeService["createFamilyRoom"]>[0],
  ) {
    return this._ns.createFamilyRoom(params);
  }

  async sendFamilyRoomMessage(
    params: Parameters<NodeService["sendFamilyRoomMessage"]>[0],
  ) {
    return this._ns.sendFamilyRoomMessage(params);
  }

  async shopGetProfile() {
    return this._ns.shopGetProfile();
  }

  async shopUpdateProfile(params: Parameters<NodeService["shopUpdateProfile"]>[0]) {
    return this._ns.shopUpdateProfile(params);
  }

  async shopListListings(params?: Parameters<NodeService["shopListListings"]>[0]) {
    return this._ns.shopListListings(params);
  }

  async shopUpsertListing(params: Parameters<NodeService["shopUpsertListing"]>[0]) {
    return this._ns.shopUpsertListing(params);
  }

  async shopSetListingStatus(params: Parameters<NodeService["shopSetListingStatus"]>[0]) {
    return this._ns.shopSetListingStatus(params);
  }

  async shopDeleteListing(params: Parameters<NodeService["shopDeleteListing"]>[0]) {
    return this._ns.shopDeleteListing(params);
  }

  async shopDraftListing(params?: Parameters<NodeService["shopDraftListing"]>[0]) {
    return this._ns.shopDraftListing(params);
  }

  async shopSaveListingMedia(params: Parameters<NodeService["shopSaveListingMedia"]>[0]) {
    return this._ns.shopSaveListingMedia(params);
  }

  async shopGetListingMedia(params: Parameters<NodeService["shopGetListingMedia"]>[0]) {
    return this._ns.shopGetListingMedia(params);
  }

  async marketSearch(params?: Parameters<NodeService["marketSearch"]>[0]) {
    return this._ns.marketSearch(params);
  }

  async marketBrowseSuggestions() {
    return this._ns.marketBrowseSuggestions();
  }

  async marketClearSearchHistory() {
    return this._ns.marketClearSearchHistory();
  }

  async marketReportSeller(params: Parameters<NodeService["marketReportSeller"]>[0]) {
    return this._ns.marketReportSeller(params);
  }

  async marketSuggestSellerReply(
    params: Parameters<NodeService["marketSuggestSellerReply"]>[0],
  ) {
    return this._ns.marketSuggestSellerReply(params);
  }

  async marketShareListing(params: Parameters<NodeService["marketShareListing"]>[0]) {
    return this._ns.marketShareListing(params);
  }

  async syncPairingKioskFromConfig() {
    return this._ns.syncPairingKioskFromConfig();
  }

  async getPairingKioskStatus() {
    return this._ns.getPairingKioskStatus();
  }

  async importFleetManifest(
    params: Parameters<NodeService["importFleetManifest"]>[0],
  ) {
    return this._ns.importFleetManifest(params);
  }

  async listFleetManifests() {
    return this._ns.listFleetManifests();
  }

  async revokeFleetManifest(manifestId: string) {
    return this._ns.revokeFleetManifest(manifestId);
  }

  async createFleetManifest(
    input: Parameters<NodeService["createFleetManifest"]>[0],
  ) {
    return this._ns.createFleetManifest(input);
  }

  async pairWithHomeNode(params: Parameters<NodeService["pairWithHomeNode"]>[0]) {
    return this._ns.pairWithHomeNode(params);
  }

  async listAuthorizedDevices() {
    return this._ns.listAuthorizedDevices();
  }

  async getBackgroundService() {
    return this._ns.getBackgroundService();
  }

  async setBackgroundService(params: { enabled: boolean }) {
    return this._ns.setBackgroundService(params);
  }

  async revokeAuthorizedDevice(params: Parameters<NodeService["revokeAuthorizedDevice"]>[0]) {
    return this._ns.revokeAuthorizedDevice(params);
  }

  async mergeAuthorizedDevices(params: Parameters<NodeService["mergeAuthorizedDevices"]>[0]) {
    return this._ns.mergeAuthorizedDevices(params);
  }

  async pruneRevokedDevices() {
    return this._ns.pruneRevokedDevices();
  }

  async listDeviceRevocations() {
    return this._ns.listDeviceRevocations();
  }

  async listTerminalSessions() {
    return this._ns.listTerminalSessions();
  }

  async createTerminalSession(params?: import("@envoymesh/api").CreateTerminalSessionParams) {
    return this._ns.createTerminalSession(params);
  }

  async closeTerminalSession(params: import("@envoymesh/api").CloseTerminalSessionParams) {
    return this._ns.closeTerminalSession(params);
  }

  async renameTerminalSession(params: import("@envoymesh/api").RenameTerminalSessionParams) {
    return this._ns.renameTerminalSession(params);
  }

  async terminalAttach(params: import("@envoymesh/api").TerminalAttachParams) {
    return this._ns.terminalAttach(params);
  }

  async terminalRunFromNaturalLanguage(params: import("@envoymesh/api").TerminalRunFromNaturalLanguageParams) {
    return this._ns.terminalRunFromNaturalLanguage(params);
  }

  async terminalExecuteProposal(params: import("@envoymesh/api").TerminalExecuteProposalParams) {
    return this._ns.terminalExecuteProposal(params);
  }

  async terminalSetAssistModelOverride(params: import("@envoymesh/api").TerminalSetAssistModelOverrideParams) {
    return this._ns.terminalSetAssistModelOverride(params);
  }

  async terminalGetAssistState(sessionId: string) {
    return this._ns.terminalGetAssistState(sessionId);
  }

  async terminalExplainScrollback(params: import("@envoymesh/api").TerminalExplainScrollbackParams) {
    return this._ns.terminalExplainScrollback(params);
  }

  async terminalSuggestCommand(params: import("@envoymesh/api").TerminalSuggestCommandParams) {
    return this._ns.terminalSuggestCommand(params);
  }

  async terminalObserveStep(params: import("@envoymesh/api").TerminalObserveStepParams) {
    return this._ns.terminalObserveStep(params);
  }

  async terminalSetInlineSuggestEnabled(params: import("@envoymesh/api").TerminalSetInlineSuggestParams) {
    return this._ns.terminalSetInlineSuggestEnabled(params);
  }

  async terminalOpenClawPlan(params: import("@envoymesh/api").TerminalOpenClawPlanParams) {
    return this._ns.terminalOpenClawPlan(params);
  }

  async terminalRunPlanStep(params: import("@envoymesh/api").TerminalRunPlanStepParams) {
    return this._ns.terminalRunPlanStep(params);
  }

  async terminalEnablePrepareMode(params: import("@envoymesh/api").TerminalEnablePrepareModeParams) {
    return this._ns.terminalEnablePrepareMode(params);
  }

  async terminalWatchStep(params: import("@envoymesh/api").TerminalWatchStepParams) {
    return this._ns.terminalWatchStep(params);
  }

  async terminalPinContextSession(params: import("@envoymesh/api").TerminalPinContextSessionParams) {
    return this._ns.terminalPinContextSession(params);
  }

  async terminalDetectFailure(params: import("@envoymesh/api").TerminalDetectFailureParams) {
    return this._ns.terminalDetectFailure(params);
  }

  async terminalSuggestFixFromFailure(params: import("@envoymesh/api").TerminalSuggestFixParams) {
    return this._ns.terminalSuggestFixFromFailure(params);
  }

  async terminalStartGoalLoop(params: import("@envoymesh/api").TerminalStartGoalLoopParams) {
    return this._ns.terminalStartGoalLoop(params);
  }

  async terminalAdvanceGoalLoop(params: import("@envoymesh/api").TerminalAdvanceGoalLoopParams) {
    return this._ns.terminalAdvanceGoalLoop(params);
  }

  async terminalCancelGoalLoop(params: import("@envoymesh/api").TerminalCancelGoalLoopParams) {
    return this._ns.terminalCancelGoalLoop(params);
  }
  async terminalClearResumeGoal(sessionId: string) {
    return this._ns.terminalClearResumeGoal(sessionId);
  }

  async terminalSendContextToAssistant(params: import("@envoymesh/api").TerminalSendContextToAssistantParams) {
    return this._ns.terminalSendContextToAssistant(params);
  }

  async terminalUpdatePlanProgress(params: import("@envoymesh/api").TerminalUpdatePlanProgressParams) {
    return this._ns.terminalUpdatePlanProgress(params);
  }

  async terminalGetScrollbackPreview(params: import("@envoymesh/api").TerminalGetScrollbackPreviewParams) {
    return this._ns.terminalGetScrollbackPreview(params);
  }

  async terminalResumeGoalLoop(params: import("@envoymesh/api").TerminalResumeGoalLoopParams) {
    return this._ns.terminalResumeGoalLoop(params);
  }

  async terminalEnableExecPane(params: import("@envoymesh/api").TerminalEnableExecPaneParams) {
    return this._ns.terminalEnableExecPane(params);
  }

  async terminalSetBackgroundWatch(params: import("@envoymesh/api").TerminalSetBackgroundWatchParams) {
    return this._ns.terminalSetBackgroundWatch(params);
  }

  async terminalClearBackgroundWatch(params: import("@envoymesh/api").TerminalClearBackgroundWatchParams) {
    return this._ns.terminalClearBackgroundWatch(params);
  }

  async openInHerdr(params?: import("@envoymesh/api").OpenInHerdrParams) {
    return this._ns.openInHerdr(params);
  }

  async terminalGetHerdrExportHint(params: import("@envoymesh/api").TerminalHerdrExportHintParams) {
    return this._ns.terminalGetHerdrExportHint(params);
  }

  async homeTerminalWsOpen(params: import("@envoymesh/api").HomeTerminalWsOpenParams) {
    return this._ns.homeTerminalWsOpen(params);
  }

  async homeTerminalWsSend(params: import("@envoymesh/api").HomeTerminalWsSendParams) {
    return this._ns.homeTerminalWsSend(params);
  }

  async homeTerminalWsClose(params?: import("@envoymesh/api").HomeTerminalWsCloseParams) {
    return this._ns.homeTerminalWsClose(params);
  }

  // -----------------------------------------------------------------------
  // AI / Knowledge Query
  // -----------------------------------------------------------------------

  async knowledgeQuery(question: string) {
    return this._ns.knowledgeQuery(question);
  }

  async draftAuthorContent(params: Parameters<NodeService["draftAuthorContent"]>[0]) {
    return this._ns.draftAuthorContent(params);
  }

  async runDocumentAgentTurn(message: string) {
    return this._ns.runDocumentAgentTurn(message);
  }

  async runOwnerAgentTurn(
    message: string,
    options?: Parameters<NodeService["runOwnerAgentTurn"]>[1],
  ) {
    return this._ns.runOwnerAgentTurn(message, options);
  }

  async envoyAi<A extends import("@envoymesh/api").EnvoyAiAction>(
    action: A,
    params?: import("@envoymesh/api").EnvoyAiActions[A]["params"],
  ) {
    return this._ns.envoyAi(action, params);
  }

  // Phase 23A — AI-curated circles
  async listAgentCircles() {
    return this._ns.listAgentCircles();
  }
  async createAgentCircle(input: {
    label: string;
    memberOwnerIds: string[];
    topicTags: string[];
  }) {
    return this._ns.createAgentCircle(input);
  }
  async updateAgentCircle(
    circleId: string,
    update: { label?: string; memberOwnerIds?: string[]; topicTags?: string[]; status?: "proposed" | "active" | "declined" | "removed" },
  ) {
    return this._ns.updateAgentCircle(circleId, update);
  }
  async deleteAgentCircle(circleId: string) {
    return this._ns.deleteAgentCircle(circleId);
  }
  async proposeAgentCircles() {
    return this._ns.proposeAgentCircles();
  }

  // Phase 27B — Mesh intelligence report
  async generateMeshIntelligenceReport() {
    return this._ns.generateMeshIntelligenceReport();
  }

  // Privacy — wipe all local data
  async clearAllUserData() {
    return this._ns.clearAllUserData();
  }

  async listLibraryItems(params?: Parameters<NodeService["listLibraryItems"]>[0]) {
    return this._ns.listLibraryItems(params);
  }

  async listAllLocalFiles(params?: Parameters<NodeService["listAllLocalFiles"]>[0]) {
    return this._ns.listAllLocalFiles(params);
  }

  async readLocalFileContent(params: Parameters<NodeService["readLocalFileContent"]>[0]) {
    return this._ns.readLocalFileContent(params);
  }

  async openLocalFile(params: Parameters<NodeService["openLocalFile"]>[0]) {
    return this._ns.openLocalFile(params);
  }

  async setLibraryItemPublished(documentId: string, published: boolean) {
    return this._ns.setLibraryItemPublished(documentId, published);
  }

  async exportLibraryItemToIpfs(documentId: string) {
    return this._ns.exportLibraryItemToIpfs(documentId);
  }

  async pinLibraryItemExternal(documentId: string) {
    return this._ns.pinLibraryItemExternal(documentId);
  }

  async getIpfsEngineStatus() {
    return this._ns.getIpfsEngineStatus();
  }

  async getRagIndexStatus() {
    return this._ns.getRagIndexStatus();
  }
  async reindexRagKnowledge(params?: { force?: boolean }) {
    return this._ns.reindexRagKnowledge(params);
  }
  async testRagEmbedding() {
    return this._ns.testRagEmbedding();
  }
  async testChatModel() {
    return this._ns.testChatModel();
  }

  async verifyLibraryItemIpfsGateway(params: Parameters<NodeService["verifyLibraryItemIpfsGateway"]>[0]) {
    return this._ns.verifyLibraryItemIpfsGateway(params);
  }

  async importToLibrary(params: Parameters<NodeService["importToLibrary"]>[0]) {
    return this._ns.importToLibrary(params);
  }

  async convertLibraryItemToMarkdown(
    params: Parameters<NodeService["convertLibraryItemToMarkdown"]>[0],
  ) {
    return this._ns.convertLibraryItemToMarkdown(params);
  }

  async saveExternalMcpSearchAsNote(
    params: Parameters<NodeService["saveExternalMcpSearchAsNote"]>[0],
  ) {
    return this._ns.saveExternalMcpSearchAsNote(params);
  }

  async listExternalMcpKnowledge(
    params?: Parameters<NodeService["listExternalMcpKnowledge"]>[0],
  ) {
    return this._ns.listExternalMcpKnowledge(params);
  }

  async importLinkedObsidianNotes(
    params: Parameters<NodeService["importLinkedObsidianNotes"]>[0],
  ) {
    return this._ns.importLinkedObsidianNotes(params);
  }

  async importExternalMcpKnowledge(
    params: Parameters<NodeService["importExternalMcpKnowledge"]>[0],
  ) {
    return this._ns.importExternalMcpKnowledge(params);
  }

  async exportNotesToLinkedObsidian(
    params: Parameters<NodeService["exportNotesToLinkedObsidian"]>[0],
  ) {
    return this._ns.exportNotesToLinkedObsidian(params);
  }

  async exportNotesToMcp(params: Parameters<NodeService["exportNotesToMcp"]>[0]) {
    return this._ns.exportNotesToMcp(params);
  }

  async resolveLibraryItemPath(relativePath: string) {
    return this._ns.resolveLibraryItemPath(relativePath);
  }

  async openLibraryItem(relativePath: string) {
    return this._ns.openLibraryItem(relativePath);
  }

  async revealLibraryItemInFileManager(relativePath: string) {
    return this._ns.revealLibraryItemInFileManager(relativePath);
  }

  async createNote(params: Parameters<NodeService["createNote"]>[0]) {
    return this._ns.createNote(params);
  }

  async deleteVaultItem(params: Parameters<NodeService["deleteVaultItem"]>[0]) {
    return this._ns.deleteVaultItem(params);
  }

  async listKbPlugins(params?: Parameters<NodeService["listKbPlugins"]>[0]) {
    return this._ns.listKbPlugins(params);
  }

  async activateKbPlugin(params: Parameters<NodeService["activateKbPlugin"]>[0]) {
    return this._ns.activateKbPlugin(params);
  }

  async deactivateKbPlugin(params: Parameters<NodeService["deactivateKbPlugin"]>[0]) {
    return this._ns.deactivateKbPlugin(params);
  }

  async getKbPluginConfig(pluginId: string) {
    return this._ns.getKbPluginConfig(pluginId);
  }

  async updateKbPluginConfig(params: Parameters<NodeService["updateKbPluginConfig"]>[0]) {
    return this._ns.updateKbPluginConfig(params);
  }

  async discoverPublishedLibrary(params?: Parameters<NodeService["discoverPublishedLibrary"]>[0]) {
    return this._ns.discoverPublishedLibrary(params);
  }

  async listAgentShareProposals() {
    return this._ns.listAgentShareProposals();
  }

  async dismissAgentShareProposal(proposalId: string) {
    return this._ns.dismissAgentShareProposal(proposalId);
  }

  async submitAgentShareProposal(params: Parameters<NodeService["submitAgentShareProposal"]>[0]) {
    return this._ns.submitAgentShareProposal(params);
  }

  async listPendingShareOffers() {
    return this._ns.listPendingShareOffers();
  }

  async shareFile(targetOwnerId: string, file: Parameters<NodeService["shareFile"]>[1]) {
    return this._ns.shareFile(targetOwnerId, file);
  }

  async acceptShare(shareId: string, savePath: string) {
    return this._ns.acceptShare(shareId, savePath);
  }

  async declineShare(shareId: string) {
    return this._ns.declineShare(shareId);
  }

  // -----------------------------------------------------------------------
  // Node Configuration
  // -----------------------------------------------------------------------

  async getNodeConfig() {
    return this._ns.getNodeConfig();
  }

  async updateNodeConfig(config: Parameters<NodeService["updateNodeConfig"]>[0]) {
    return this._ns.updateNodeConfig(config);
  }

  async getSetupSponsorFriendConfig() {
    return this._ns.getSetupSponsorFriendConfig();
  }

  async getSetupSponsorFriendStatus() {
    return this._ns.getSetupSponsorFriendStatus();
  }

  async getHomeBackupStatus() {
    return this._ns.getHomeBackupStatus();
  }

  async createHomeBackup(params?: Parameters<NodeService["createHomeBackup"]>[0]) {
    return this._ns.createHomeBackup(params);
  }

  async restoreHomeBackup(params: Parameters<NodeService["restoreHomeBackup"]>[0]) {
    return this._ns.restoreHomeBackup(params);
  }

  async runSetupSponsorFriend(input?: { forceBypassGuards?: boolean }) {
    return this._ns.runSetupSponsorFriend(input);
  }

  async listRelays() {
    return this._ns.listRelays();
  }

  async addRelay(addr: string, level?: number, region?: string) {
    return this._ns.addRelay(addr, level, region);
  }

  async removeRelay(relayId: string) {
    return this._ns.removeRelay(relayId);
  }

  // -----------------------------------------------------------------------
  // Node Lifecycle
  // -----------------------------------------------------------------------

  async initNode(profileDir: string, options?: Parameters<NodeService["initNode"]>[1]) {
    return this._ns.initNode(profileDir, options);
  }

  async getNodeStatus() {
    return { status: this._ns.getNodeStatus() };
  }

  async startNode() {
    await this._ns.startNode();
  }

  async stopNode() {
    await this._ns.stopNode();
  }

  async waitForConnection(_timeoutMs?: number) {
    // In-process — node is always available
    return;
  }

  // -----------------------------------------------------------------------
  // Events
  // -----------------------------------------------------------------------

  on<K extends keyof NodeServiceEvents>(
    event: K,
    handler: (data: NodeServiceEvents[K]) => void,
  ): () => void {
    const unsub = this._ns.on(event, handler);
    // Also track in case of reconnect
    this._cleanups.set(event, unsub);
    return unsub;
  }
}

/**
 * Create a DirectCallClient bound to the given NodeService instance.
 */
export function createDirectCallClient(nodeService: NodeService): NodeServiceClient {
  return new DirectCallClient(nodeService);
}
