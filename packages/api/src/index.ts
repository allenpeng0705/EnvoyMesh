export * from "./envoy-ai-thread.js";
export * from "./envoy-ai.js";
export { ENVOYMESH_VERSION } from "./version.js";
export type {
  OpenClawPluginInfo,
  OpenClawPluginDetail,
} from "./openclaw-plugin.js";
export * from "./model-thinking.js";
export * from "./author-content-draft.js";
export * from "./ai-knowledge-base.js";
export * from "./context-memory.js";
export * from "./embedding-presets.js";
export * from "./ai-embedding-limits.js";
export * from "./rag-index-status.js";
export * from "./chat-model-probe.js";
export * from "./connectivity-tuning.js";
export * from "./contact-ai-access.js";
export * from "./ai-identity-prefix.js";
export * from "./ai-settings.js";
export * from "./autonomous-policy.js";
export * from "./auto-reply-limits.js";
export * from "./agent-circle.js";
export * from "./envoy-pair-uri.js";
export * from "./pairing-token.js";
export * from "./envoy-contact-link.js";
export * from "./envoy-url.js";
export * from "./setup-sponsor-friend.js";
export * from "./home-backup.js";
export * from "./wan-join-invite-limits.js";
export * from "./chat-device-auth.js";
export * from "./chat-attachments.js";
export * from "./chat-actor.js";
export * from "./agent-visibility.js";
export * from "./agent-activity-map.js";
export * from "./agent-interaction.js";
export * from "./agent-network-mode.js";
export * from "./ext-agent.js";
export * from "./approval-queue.js";
export * from "./approval-executor.js";
export * from "./task-dispatcher.js";
export * from "./default-bootstrap.js";
/** Node/relay only — uses timing-safe compare; import `@envoymesh/api/community-relay-join`. */
export type { RelayJoinDecision, RelayJoinRateLimiter } from "./community-relay-join.js";
export * from "./relay-roster.js";
export * from "./group-chat-delivery.js";
export * from "./node-service.js";
// The reusable half of the RPC contract, exported directly as well as through
// `node-service.js` (plan §10 E9 dual-export window).
export * from "./core-node-service.js";
/** Phase 34: re-export the typed `Artifact` discriminated union so the Social UI can render task.results. */
export type {
  Artifact,
  CompositeArtifact,
  CompositeArtifactPart,
  FileArtifact,
  ChainReport,
  ChainReportSection,
  StructuredArtifact,
  TextArtifact,
  TaskResultPayload,
} from "@envoymesh/protocol";
export * from "./bond-target.js";
export * from "./document-autonomy.js";
export * from "./profile-media.js";
export * from "./strip-image-metadata.js";
export * from "./document-agent-loop.js";
export * from "./owner-agent-loop.js";
export * from "./owner-agent-types.js";
export * from "./answer-block-file.js";
export * from "./owner-agent-tool-allowlist.js";
export * from "./owner-agent-planner.js";
export * from "./library-request-share.js";
export * from "./transfer-status.js";
export * from "./chain-input-delivery.js";
export * from "./chain-artifact-delivery.js";
export * from "./knowledge-syndication.js";
export * from "./kb-plugin.js";
export * from "./envoy-disclosure.js";
export * from "./emp-supported-capabilities.js";
export * from "./agent-network-membership.js";
export * from "./agent-network-score.js";
export * from "./chain-assigner-capability.js";
export * from "./chain-team-strategy.js";
export * from "./chain-speculation.js";
export * from "./agent-network-diagnostics.js";
export * from "./capability-intent-routing.js";
export * from "./capability-provider.js";
export * from "./capability-route-executor.js";
export * from "./social-proxy-session.js";
export * from "./document-acquisition.js";
export * from "./friend-autopilot.js";
export * from "./social-proxy-schedule.js";
export * from "./meet-people-preset.js";
export * from "./bonded-resource-shortlist-schedule.js";
export * from "./ipfs-pinning.js";
export * from "./wan-join-invite.js";
export * from "./company-invite.js";
export * from "./family-profile.js";
export * from "./shop.js";
export * from "./kiosk-status.js";
export * from "./fleet-manifest.js";
export * from "./fleet-workers-ensure.js";
export * from "./fleet-bootstrap.js";
export * from "./h2a-wire-semantics.js";
export * from "./owner-did-presentation.js";
/** Types only — runtime lives in `@envoymesh/api/did-import` (Node identity / crypto). */
export type { ResolveDidImportResult, ResolvedDidImport } from "./did-import.js";
export * from "./wan-signoff-evidence.js";
export * from "./commerce-receipt.js";
export * from "./wan-two-nat-checklist.js";
export * from "./discovery-hop.js";
export * from "./discovery-privacy.js";
/** Types only — runtime lives in `@envoymesh/api/discovery-referral-attestation`. */
export type { UnsignedDiscoveryReferralAttestation } from "./discovery-referral-attestation.js";
export * from "./sync-state.js";
export * from "./ws-protocol.js";
// Explicit rather than star-only: `ws-protocol.js` is product-bound and stays out of
// `api/core`, so the shared pairing payloads are re-exported from `protocol` directly.
export type { PairingPayload, PairWithHomeNodeParams } from "@envoymesh/protocol";
// Explicit rather than `export *`: `ws-protocol.js` re-exports these two as well,
// and two star-exports of the same name is TS2308. The explicit form wins, and
// it is what puts them on `@envoymesh/api/core` (that file is filtered from this
// barrel by the manifest).
export type { ModelProviderConfig, ModelProviderMode } from "./model-provider-config.js";
export * from "./terminal.js";
export * from "./terminal-agent.js";
export * from "./pi-agent.js";
export * from "./eh-user-question.js";
export * from "./eh-turn-hints.js";
export * from "./eh-prompt-busy.js";
export * from "./eh-activity.js";
export * from "./eh-timeouts.js";
export * from "./eh-turn.js";
export * from "./eh-chat-history.js";
export * from "./eh-timeline.js";
export * from "./pi-timeline.js";
export * from "./ext-timeline.js";
export * from "./coding-ui-bucket.js";
export * from "./coding-harness.js";
export * from "./coding-harness-runtime.js";
export * from "./coding-review-ref.js";
export * from "./eh-mesh-work.js";
export * from "./coding-heartbeat.js";
export * from "./coding-schedule.js";
export * from "./eh-turn-review.js";
export * from "./eh-ux-telemetry.js";
export * from "./eh-chat-task.js";
export * from "./eh-permission.js";
export * from "./eh-files-changed.js";
export * from "./ai-bot.js";
export * from "./pi-native-providers.js";
export * from "./model-provider-presets.js";
export * from "./envoy-local.js";
export * from "./envoy-local-strata.js";
export * from "./terminal-wire.js";
export * from "./home-remote.js";
/** Explicit export: Vite pre-bundle can skip `bondTrustRank` when re-exported only via star from `node-service`. */
export { bondTrustRank } from "./bond-trust-rank.js";
/** Explicit export: Vite/Rollup may not trace star re-exports from `node-service`. */
export {
  MAX_CHAT_ATTACHMENT_BYTES,
  MAX_LIBRARY_ITEM_PREVIEW_BYTES,
} from "./node-service.js";
export {
  chatRoomThreadKey,
  parseChatRoomThreadKey,
  isChatRoomThreadKey,
} from "./chat-room-thread.js";
export {
  deriveLocationDiscoveryTopics,
  locationSearchTopics,
  encodeGeohash,
  decodeGeohash,
  NEARBY_GEOHASH_PRECISION,
  normalizeLocationSlug,
  normalizeCountryCode,
  parseGeoDiscoveryTopic,
  formatGeoTopicLabel,
  geohashNeighborPrefixes,
  GEO_TOPIC_PREFIX,
  hashDiscoveryTag,
  hashGeoDiscoveryTopics,
  geoDiscoveryTagHashesFromProfile,
  matchGeoDiscoveryTagHashes,
  friendMatchingGeoSearchTopics,
  friendMatchingGeoTagHashes,
  resolveFriendMatchingGeoInput,
} from "./discovery-location.js";
export type { FriendMatchingGeoScope } from "./discovery-location.js";
export type { DiscoveryLocation, DiscoveryLocationPrecision } from "@envoymesh/protocol";
export {
  profileCapabilityTags,
  profileCapabilityDiscoveryTopics,
  syncProfileTagsToManifestCapabilities,
} from "./profile-capabilities.js";
export type { ProfileCapabilityEntry } from "./profile-capabilities.js";
export * from "./web-content-default-templates.js";
/** Phase 48D — A2A Task Bridge types (JSON-RPC envelope + executor interface). */
export * from "./a2a-bridge-types.js";
/** Phase 48C — Shared A2A v1.0 Agent Card types + builders (node + relay). */
export * from "./a2a-agent-card.js";
/** Explicit export: Social UI imports these; keep browser-safe (no node-only deps). */
export {
  mergeGroupDeliveryAck,
  groupDeliveryRecipientCount,
  isGroupDeliveryComplete,
  hasPartialGroupDelivery,
} from "./group-chat-delivery.js";
