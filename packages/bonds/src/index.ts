import type {
  Capability,
  EnvoyIntent,
  Mandate,
  MandateAction,
  MandateCostLimit,
  MandatePeerScope,
  Sensitivity,
} from "@envoymesh/protocol";

export type BondLevel = "self" | "direct" | "referred" | "public" | "blocked";

export type PolicyDecision =
  | { action: "allow"; maxSensitivity: Sensitivity }
  | { action: "deny"; reason: string }
  | { action: "challenge"; challengeType: "referral_or_manual_approval" }
  | { action: "approval_required"; reason: string };

export interface BondRecord {
  peerId: string;
  level: BondLevel;
  displayName?: string;
}

export interface PolicyRequest {
  peerId: string;
  bondLevel: BondLevel;
  intent: EnvoyIntent;
  requestedSensitivity?: Sensitivity;
  allowRawFiles?: boolean;
}

export type CapabilityDecision =
  | { action: "allow" }
  | { action: "deny"; reason: string; requiredCapabilities: Capability[] };

export type MandateActionDecision =
  | { action: "allow" }
  | { action: "deny"; reason: string }
  | { action: "approval_required"; reason: string };

export interface MandateActionRequest {
  mandate: Mandate;
  requestedAction: MandateAction;
  peerScope?: MandatePeerScope;
  requestedSensitivity?: Sensitivity;
  requestedCost?: MandateCostLimit;
  now?: string;
}

const sensitivityRank: Record<Sensitivity, number> = {
  public: 0,
  friends: 1,
  trusted: 2,
  private: 3,
};

const capabilityRequirements: Partial<Record<EnvoyIntent, Capability[][]>> = {
  "agent.card.request": [["message.send"], ["ui.channel"]],
  "agent.card.response": [["message.send"], ["ui.channel"]],
  "auth.challenge": [["message.send"], ["ui.channel"]],
  "auth.challenge.response": [["message.send"], ["ui.channel"]],
  "system.signal": [["message.send"], ["mesh.listen"], ["mesh.discovery"], ["ui.channel"]],
  "bond.request": [["message.send"]],
  "bond.challenge": [["message.send"]],
  "bond.challenge.response": [["message.send"]],
  "discovery.request": [["mesh.discovery"], ["message.send"]],
  "discovery.response": [["mesh.discovery"], ["message.send"]],
  "social.intro.sync": [["message.send"]],
  "social.intro.propose": [["message.send"], ["ui.channel"]],
  "social.intro.owner-ready": [["message.send"]],
  "chat.message": [["message.send"]],
  "chat.room.sync": [["message.send"]],
  "chat.room.message": [["message.send"]],
  "feed.notify": [["message.send"]],
  "feed.engage": [["message.send"]],
  "market.announce": [["message.send"]],
  "market.search": [["message.send"]],
  "market.search.result": [["message.send"]],
  "knowledge.query": [["vault.retrieve"]],
  "knowledge.response": [["message.send"]],
  // Phase 45 — Web Content Browsing. library.read serves raw content
  // (files, images, PDFs) over the mesh; vault.retrieve is the closest
  // existing capability. library.read.response intentionally has NO
  // entry here — evaluateCapability returns "allow" for intents not in
  // the table, which is correct (the response just echoes bytes back).
  "library.read": [["vault.retrieve"]],
  "task.mandate": [["message.send"]],
  "task.propose": [["message.send"]],
  "task.negotiate": [["message.send"]],
  "task.accept": [["task.execute"]],
  "task.reject": [["message.send"]],
  "task.cancel": [["message.send"], ["approval.prompt"]],
  "task.heartbeat": [["message.send"], ["task.execute"]],
  "task.result": [["message.send"]],
  "report.create": [["task.execute"], ["message.send"]],
  "sync.state": [["device.sync"]],
};

export function evaluateCapability(
  intent: EnvoyIntent,
  capabilities: readonly Capability[],
): CapabilityDecision {
  const alternatives = capabilityRequirements[intent];

  if (!alternatives) {
    return { action: "allow" };
  }

  if (alternatives.some((required) => required.every((capability) => capabilities.includes(capability)))) {
    return { action: "allow" };
  }

  return {
    action: "deny",
    reason: `missing capability for ${intent}`,
    requiredCapabilities: [...new Set(alternatives.flat())],
  };
}

export function evaluatePolicy(request: PolicyRequest): PolicyDecision {
  if (request.bondLevel === "blocked") {
    return { action: "deny", reason: "peer is blocked" };
  }

  if (request.allowRawFiles) {
    return { action: "approval_required", reason: "raw file sharing requires approval" };
  }

  if (request.bondLevel === "public") {
    return evaluatePublicPolicy(request.intent);
  }

  if (request.bondLevel === "referred") {
    return evaluateReferredPolicy(request);
  }

  if (request.bondLevel === "direct") {
    return limitSensitivity(request.requestedSensitivity, "friends");
  }

  return { action: "allow", maxSensitivity: "private" };
}

function evaluatePublicPolicy(intent: EnvoyIntent): PolicyDecision {
  if (intent === "bond.request" || intent === "bond.challenge.response") {
    return { action: "challenge", challengeType: "referral_or_manual_approval" };
  }

  if (intent === "social.intro.sync") {
    return { action: "allow", maxSensitivity: "public" };
  }

  if (intent === "social.intro.propose") {
    return { action: "challenge", challengeType: "referral_or_manual_approval" };
  }

  if (intent === "system.ping") {
    return { action: "allow", maxSensitivity: "public" };
  }

  // Phase 44B: allow public peers to query public knowledge items only.
  // Rate limiting is enforced in the knowledge-query inbound handler.
  if (intent === "knowledge.query") {
    return { action: "allow", maxSensitivity: "public" };
  }

  // Phase 63C — strangers may search public market listings (rate-limited inbound).
  if (intent === "market.search" || intent === "market.search.result") {
    return { action: "allow", maxSensitivity: "public" };
  }

  // Phase 45 — Web Content Browsing. Public-tier readers can fetch
  // public-visibility items; the per-item visibility is checked in the
  // inbound handler against this maxSensitivity.
  if (intent === "library.read") {
    return { action: "allow", maxSensitivity: "public" };
  }

  // Agent card exchange — cards carry only public data (displayName,
  // capabilities, publicTopics). Allowing public-tier requests ensures
  // agent card exchange works even when one side's trust store was wiped
  // (e.g. Windows config race condition). Without this, a peer whose
  // trust records were lost will deny all agent.card requests, making
  // them invisible in Agent Network / Team jobs until a manual re-bond.
  if (intent === "agent.card.request" || intent === "agent.card.response") {
    return { action: "allow", maxSensitivity: "public" };
  }

  return { action: "deny", reason: "public peers cannot use this intent" };
}

function evaluateReferredPolicy(request: PolicyRequest): PolicyDecision {
  if (request.intent === "knowledge.query") {
    return limitSensitivity(request.requestedSensitivity, "public");
  }

  // Phase 45 — referred peers may read up to bonded (friends) web content.
  // Per-item visibility is still enforced by the inbound handler.
  if (request.intent === "library.read") {
    return limitSensitivity(request.requestedSensitivity, "friends");
  }

  // Phase 45E — referred bonds may receive publish notify (metadata only).
  if (request.intent === "feed.notify" || request.intent === "feed.engage") {
    return { action: "allow", maxSensitivity: "public" };
  }

  // Phase 63 — referred bonds may receive market.announce (listing metadata).
  if (request.intent === "market.announce") {
    return { action: "allow", maxSensitivity: "public" };
  }

  // Phase 63C — referred peers may search / answer market listings.
  if (request.intent === "market.search" || request.intent === "market.search.result") {
    return { action: "allow", maxSensitivity: "public" };
  }

  if (
    request.intent === "social.intro.sync" ||
    request.intent === "social.intro.propose" ||
    request.intent === "social.intro.owner-ready"
  ) {
    return { action: "allow", maxSensitivity: "public" };
  }

  if (request.intent === "system.ping" || request.intent === "bond.request") {
    return { action: "allow", maxSensitivity: "public" };
  }

  // Phase 9/43 — referred peers may exchange agent cards so Team jobs / Agent
  // Network can discover workers past a direct-friend boundary. Cards are
  // public-sensitivity only (no private data is carried); the response
  // handler verifies trust before caching.
  if (request.intent === "agent.card.request" || request.intent === "agent.card.response") {
    return { action: "allow", maxSensitivity: "public" };
  }

  return { action: "approval_required", reason: "referred peer requires approval" };
}

function limitSensitivity(
  requestedSensitivity: Sensitivity | undefined,
  maximumAllowed: Sensitivity,
): PolicyDecision {
  const requested = requestedSensitivity ?? maximumAllowed;

  if (sensitivityRank[requested] > sensitivityRank[maximumAllowed]) {
    return {
      action: "approval_required",
      reason: `requested sensitivity exceeds ${maximumAllowed}`,
    };
  }

  return { action: "allow", maxSensitivity: requested };
}

export function evaluateMandateAction(request: MandateActionRequest): MandateActionDecision {
  if (new Date(request.mandate.expiresAt).getTime() <= new Date(request.now ?? new Date().toISOString()).getTime()) {
    return { action: "deny", reason: "mandate has expired" };
  }

  if (request.mandate.disallowedActions.includes(request.requestedAction)) {
    return { action: "deny", reason: `${request.requestedAction} is explicitly disallowed` };
  }

  if (!request.mandate.allowedActions.includes(request.requestedAction)) {
    return { action: "approval_required", reason: `${request.requestedAction} is outside mandate actions` };
  }

  if (
    request.peerScope &&
    !request.mandate.allowedPeerScopes.includes(request.peerScope)
  ) {
    return { action: "approval_required", reason: `${request.peerScope} peer scope is outside mandate` };
  }

  if (
    request.requestedSensitivity &&
    sensitivityRank[request.requestedSensitivity] > sensitivityRank[request.mandate.maxSensitivity]
  ) {
    return {
      action: "approval_required",
      reason: `requested sensitivity exceeds ${request.mandate.maxSensitivity}`,
    };
  }

  if (request.requestedCost) {
    const costDecision = evaluateMandateCost(request.requestedCost, request.mandate.maxCost);
    if (costDecision) {
      return costDecision;
    }
  }

  if (request.mandate.requiresApprovalFor.includes(request.requestedAction)) {
    return { action: "approval_required", reason: `${request.requestedAction} requires owner approval` };
  }

  return { action: "allow" };
}

function evaluateMandateCost(
  requestedCost: MandateCostLimit,
  maxCost: MandateCostLimit,
): Extract<MandateActionDecision, { action: "approval_required" }> | undefined {
  if (requestedCost.currency !== maxCost.currency) {
    return {
      action: "approval_required",
      reason: `requested currency ${requestedCost.currency} differs from mandate currency ${maxCost.currency}`,
    };
  }

  if (requestedCost.amount > maxCost.amount) {
    return {
      action: "approval_required",
      reason: `requested cost exceeds ${maxCost.amount} ${maxCost.currency}`,
    };
  }

  return undefined;
}

// ============================================
// Sliding-window rate limiter for per-peer DHT capability topic queries
// ============================================

interface RateLimitEntry {
  count: number;
  windowStart: number;
}

/** In-memory sliding-window rate limit state, keyed by peerId. */
const queryRateLimiters = new Map<string, RateLimitEntry>();

/** Soft cap on tracked peers per limiter — a flood of one-off peerIds must not
 * grow the maps without bound (they only self-clean when the same peer returns). */
export const RATE_LIMIT_MAX_TRACKED_PEERS = 10_000;

/** Lazy prune: drop expired windows, then oldest entries (insertion order),
 * until the map is back under the cap. Runs only when the cap is exceeded. */
function pruneRateLimiterMap(
  map: Map<string, RateLimitEntry>,
  now: number,
  windowMs: number,
): void {
  if (map.size <= RATE_LIMIT_MAX_TRACKED_PEERS) return;
  for (const [peerId, entry] of map) {
    if (now - entry.windowStart >= windowMs) map.delete(peerId);
  }
  while (map.size > RATE_LIMIT_MAX_TRACKED_PEERS) {
    const oldest = map.keys().next();
    if (oldest.done) break;
    map.delete(oldest.value);
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number; // absolute ms timestamp when the window resets
}

/**
 * Check (and update) the per-peer rate limit for capability-topic DHT queries.
 * Uses a sliding window: each call within `windowMs` counts against the budget.
 * When the window expires, the counter resets.
 *
 * @param peerId     - The peer making the query
 * @param maxQueries  - Maximum queries allowed per window (default 30)
 * @param windowMs    - Window size in ms (default 60_000 = 1 minute)
 */
export function checkCapabilityTopicRateLimit(
  peerId: string,
  maxQueries: number = 30,
  windowMs: number = 60_000,
): RateLimitResult {
  const now = Date.now();
  const entry = queryRateLimiters.get(peerId);

  if (!entry || now - entry.windowStart >= windowMs) {
    // Start a new window
    pruneRateLimiterMap(queryRateLimiters, now, windowMs);
    queryRateLimiters.set(peerId, { count: 1, windowStart: now });
    return { allowed: true, remaining: maxQueries - 1, resetAt: now + windowMs };
  }

  if (entry.count >= maxQueries) {
    return { allowed: false, remaining: 0, resetAt: entry.windowStart + windowMs };
  }

  entry.count++;
  return { allowed: true, remaining: maxQueries - entry.count, resetAt: entry.windowStart + windowMs };
}

// ============================================
// Phase 44B: Rate limiter for public knowledge queries
// ============================================

/** In-memory sliding-window rate limit state for public knowledge queries, keyed by peerId. */
const publicKnowledgeRateLimiters = new Map<string, RateLimitEntry>();

/**
 * Check (and update) the per-peer rate limit for public knowledge queries.
 * Stricter than capability-topic queries: 5 per minute by default.
 * Uses the same sliding-window pattern as {@link checkCapabilityTopicRateLimit}.
 *
 * @param peerId      - The peer making the knowledge query
 * @param maxQueries   - Maximum queries allowed per window (default 5)
 * @param windowMs     - Window size in ms (default 60_000 = 1 minute)
 */
export function checkPublicKnowledgeRateLimit(
  peerId: string,
  maxQueries: number = 5,
  windowMs: number = 60_000,
): RateLimitResult {
  const now = Date.now();
  const entry = publicKnowledgeRateLimiters.get(peerId);

  if (!entry || now - entry.windowStart >= windowMs) {
    pruneRateLimiterMap(publicKnowledgeRateLimiters, now, windowMs);
    publicKnowledgeRateLimiters.set(peerId, { count: 1, windowStart: now });
    return { allowed: true, remaining: maxQueries - 1, resetAt: now + windowMs };
  }

  if (entry.count >= maxQueries) {
    return { allowed: false, remaining: 0, resetAt: entry.windowStart + windowMs };
  }

  entry.count++;
  return { allowed: true, remaining: maxQueries - entry.count, resetAt: entry.windowStart + windowMs };
}
