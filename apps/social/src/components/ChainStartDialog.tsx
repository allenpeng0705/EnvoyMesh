/**
 * Phase 43B — Plan preview + one-click chain launch from chat.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { ChainPreviewGoalResult, ChainPreviewSuggestedWorker, ChainStartFromGoalResult, BondRecord, CachedAgentCardSummary, ChainTeamStrategyId, AgentNetworkDiagnosticsWorker } from "@envoymesh/api";
import { listChainTeamStrategyPresets } from "@envoymesh/api";

import { useT } from "../context/I18nContext.js";
import { useNodeService } from "../hooks/useNodeService.js";
import { useToast } from "../hooks/useToast.js";
import { isTeamJobReady } from "../lib/chain-bond-health.js";
import type { ChainBondHealth } from "../lib/chain-bond-health.js";
import {
  buildFleetReadinessChecklist,
  summarizeFleetReadinessInput,
} from "../lib/fleet-readiness.js";
import { collectFleetWorkerGaps } from "../lib/fleet-worker-gaps.js";
import { AgentNetworkSkillsPreview } from "./AgentNetworkSkillsPreview.js";
import { FleetReadinessPanel } from "./FleetReadinessPanel.js";

export interface WorkerCandidate {
  bond: BondRecord;
  card: CachedAgentCardSummary | undefined;
  health: ChainBondHealth;
  /** Local agent (team job creator) — labeled "You"; same select/order rules as peers. */
  isSelf?: boolean;
}

/** Stable default — a fresh `[]` each render retriggers candidate memos/effects. */
const EMPTY_WORKER_CANDIDATES: WorkerCandidate[] = [];

export interface ChainStartAttachment {
  fileName: string;
  relativePath: string;
  label?: string;
}

export interface ChainStartDialogProps {
  /** Effective goal sent to chainPreviewGoal / chainStartFromGoal (may include Attachments:). */
  goal: string;
  /** User-authored goal only; when set, shown instead of the effective goal string. */
  displayGoal?: string;
  /** Phase 67A — built-in or saved recipe id for cost defaults / resolve. */
  templateId?: string;
  /** Read-only files imported for this launch (shown below the goal). */
  attachments?: ChainStartAttachment[];
  onClose: () => void;
  onStarted?: (chainId: string) => void;
  /** Optional — send the user to Discover when no workers are available. */
  onOpenDiscover?: () => void;
  /** Optional — Team jobs → Manage workers (Join / fleet). */
  onOpenManageWorkers?: () => void;
  /** Optional — Settings → AI for engine offline. */
  onOpenSettingsAi?: () => void;
  /** Refresh bonded agent cards / local worker card. */
  onRefreshWorkers?: () => void;
  /** Re-run reachability probe. */
  onRetryReachability?: () => void;
  /** Local Join Agent Network. */
  localJoinEnabled?: boolean;
  /** Local AN engine ready (`null` = unknown). */
  engineReady?: boolean | null;
  /** Bonded peer count excluding local You (for checklist). */
  bondedPeerCount?: number;
  /** Bonded contacts with agent-card health, passed from ChainsView. */
  workerCandidates?: WorkerCandidate[];
  /** Phase 66A — 60F diagnostics for lease-aware gaps. */
  diagnosticsWorkers?: AgentNetworkDiagnosticsWorker[];
  /**
   * Seed from the New team job composer chooser. When set, overrides
   * chainGetDefaults for the first preview (Job settings can still change it).
   */
  assignmentMode?: "skill" | "role";
  /** Phase 67B — preselect these agent peer ids (chat-scoped workers). */
  initialPreferredPeerIds?: string[];
}

export function ChainStartDialog({
  goal,
  displayGoal,
  templateId,
  attachments = [],
  onClose,
  onStarted,
  onOpenDiscover,
  onOpenManageWorkers,
  onOpenSettingsAi,
  onRefreshWorkers,
  onRetryReachability,
  localJoinEnabled = false,
  engineReady = null,
  bondedPeerCount,
  workerCandidates = EMPTY_WORKER_CANDIDATES,
  diagnosticsWorkers,
  assignmentMode: assignmentModeProp,
  initialPreferredPeerIds,
}: ChainStartDialogProps) {
  const t = useT();
  const nodeService = useNodeService();
  const { showToast } = useToast();
  const [preview, setPreview] = useState<ChainPreviewGoalResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [recipeLabel, setRecipeLabel] = useState("");
  const [savingRecipe, setSavingRecipe] = useState(false);
  const [showCostUi, setShowCostUi] = useState(false);
  const [iterationMaxRounds, setIterationMaxRounds] = useState(1);
  const [extendMaxStepsPerRound, setExtendMaxStepsPerRound] = useState(2);
  const [iterationJudgeMode, setIterationJudgeMode] = useState<
    "llm" | "always_stop" | "owner"
  >("llm");
  const [showJobSettings, setShowJobSettings] = useState(false);
  /** Phase 58E — empty = this node; else bonded ready peer agent id. */
  const [assignerPeerId, setAssignerPeerId] = useState("");
  const [assignerSelection, setAssignerSelection] = useState<"local" | "best_capable">("local");
  const [assignmentMode, setAssignmentMode] = useState<"skill" | "role">(
    assignmentModeProp === "role" ? "role" : "skill",
  );
  const [teamStrategyId, setTeamStrategyId] = useState<ChainTeamStrategyId>("balanced");
  /** Phase 59D — referenced (default) vs all attachments. */
  const [inputDeliveryScope, setInputDeliveryScope] = useState<"referenced" | "all">(
    "referenced",
  );
  /**
   * MAP §8.1 — owner-flagged criticality. `"high"` escalates `partial` /
   * `disputed` worker verdicts to cross-agent verification.
   */
  const [criticality, setCriticality] = useState<"normal" | "high">("normal");
  /** Wait for defaults so the first preview uses the node default mode. */
  const [defaultsReady, setDefaultsReady] = useState(assignmentModeProp != null);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const iterationTouchedRef = useRef(false);
  const assignmentModeTouchedRef = useRef(assignmentModeProp != null);
  const teamStrategyTouchedRef = useRef(false);
  const assignerSelectionTouchedRef = useRef(false);

  const strategyPresets = useMemo(() => listChainTeamStrategyPresets(), []);

  // Team member selection — track by agent peer ID (card.sourceAgentPeerId)
  const [selectedPeerIds, setSelectedPeerIds] = useState<Set<string>>(() => {
    if (initialPreferredPeerIds && initialPreferredPeerIds.length > 0) {
      return new Set(initialPreferredPeerIds);
    }
    return new Set();
  });
  // True once the owner manually toggles a worker. Until then the selection
  // mirrors the system's suggested pool (auto-first); the launch path treats
  // an untouched selection as "use the recommended pool as-is".
  // Phase 67B: chat-seeded preferred peers count as an intentional selection.
  const selectionTouchedRef = useRef(
    Boolean(initialPreferredPeerIds && initialPreferredPeerIds.length > 0),
  );

  // A contact is selectable for a team job only when all three readiness
  // dimensions pass: a fresh agent card, opted into the Agent Network, and
  // currently online. "unknown" online (probe still in flight) stays selectable
  // so the UI doesn't dead-lock while the batch RPC loads; explicit "offline"
  // sinks to non-selectable — team jobs can only run on reachable workers.
  const selectableCandidates = useMemo(
    () => workerCandidates.filter((w) => isTeamJobReady(w.card, w.health)),
    [workerCandidates],
  );

  const assignerCandidates = useMemo(
    () =>
      selectableCandidates.filter(
        (w) => !w.isSelf && Boolean(w.card?.sourceAgentPeerId),
      ),
    [selectableCandidates],
  );

  const readiness = useMemo(() => {
    const peerBonds =
      bondedPeerCount ??
      workerCandidates.filter((w) => !w.isSelf).length;
    return buildFleetReadinessChecklist(
      summarizeFleetReadinessInput({
        localJoin: localJoinEnabled,
        engineReady: localJoinEnabled ? engineReady : null,
        bondedPeerCount: peerBonds,
        candidates: workerCandidates,
        diagnosticsWorkers,
      }),
    );
  }, [bondedPeerCount, diagnosticsWorkers, engineReady, localJoinEnabled, workerCandidates]);

  const workerGaps = useMemo(
    () =>
      collectFleetWorkerGaps({
        candidates: workerCandidates.map((w) => ({
          isSelf: w.isSelf,
          ownerId: w.bond.peerOwnerId,
          displayName:
            w.bond.displayName ?? w.card?.displayName ?? w.bond.peerOwnerId,
          card: w.card,
          health: w.health,
        })),
        diagnosticsWorkers,
      }),
    [diagnosticsWorkers, workerCandidates],
  );

  const handleCopyWorkerInvite = useCallback(async () => {
    setInviteBusy(true);
    try {
      const result = await nodeService.createCompanyInvite({
        note: "Team jobs worker invite",
        expiresInHours: 72,
      });
      await navigator.clipboard.writeText(result.uri);
      setInviteCopied(true);
      showToast(t("chains.start.inviteCopied", "Invite link copied"), "success");
      window.setTimeout(() => setInviteCopied(false), 4000);
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setInviteBusy(false);
    }
  }, [nodeService, showToast, t]);

  const readinessPanel = (
    <FleetReadinessPanel
      readiness={readiness}
      workerGaps={workerGaps}
      onManageWorkers={
        onOpenManageWorkers
          ? () => {
              onClose();
              onOpenManageWorkers();
            }
          : undefined
      }
      onOpenSettingsAi={
        onOpenSettingsAi
          ? () => {
              onClose();
              onOpenSettingsAi();
            }
          : undefined
      }
      onOpenDiscover={
        onOpenDiscover
          ? () => {
              onClose();
              onOpenDiscover();
            }
          : undefined
      }
      onRefreshCards={onRefreshWorkers}
      onRetryProbe={onRetryReachability}
    />
  );

  const noWorkersHelp = (
    <>
      <h4 className="chain-start-no-workers__title">{t("chains.start.noWorkersTitle")}</h4>
      <p className="chain-start-no-workers__desc">{t("chains.start.noWorkersDesc")}</p>
      {workerCandidates.filter((w) => !w.isSelf && w.health.optIn).length > 0 ? (
        <ul className="chain-start-no-workers__joined" data-testid="chain-start-joined-workers">
          {workerCandidates
            .filter((w) => !w.isSelf && w.health.optIn)
            .slice(0, 6)
            .map((w) => (
              <li key={w.bond.peerOwnerId}>
                {w.bond.displayName ?? w.card?.displayName ?? w.bond.peerOwnerId}
                {w.health.onlineStatus === "online"
                  ? ` · ${t("chains.start.contactReady")}`
                  : ` · ${t("chains.start.contactNotSelectable")}`}
              </li>
            ))}
        </ul>
      ) : null}
      <div className="chain-start-no-workers__actions">
        {onOpenManageWorkers ? (
          <button
            type="button"
            className="primary"
            data-testid="chain-start-office-lan-cta"
            onClick={() => {
              onClose();
              onOpenManageWorkers();
            }}
          >
            {t("chains.start.openOfficeLan", "Set up Office LAN (≈10 min)")}
          </button>
        ) : null}
        <button
          type="button"
          className="secondary"
          data-testid="chain-start-copy-invite"
          disabled={inviteBusy}
          onClick={() => void handleCopyWorkerInvite()}
        >
          {inviteBusy
            ? t("chains.start.copyingInvite", "Creating invite…")
            : inviteCopied
              ? t("chains.start.inviteCopied", "Invite link copied")
              : t("chains.start.copyInvite", "Copy worker invite link")}
        </button>
        {onOpenDiscover ? (
          <button
            type="button"
            className="secondary"
            data-testid="chain-start-open-discover"
            onClick={() => {
              onClose();
              onOpenDiscover();
            }}
          >
            {t("chains.start.openDiscover")}
          </button>
        ) : null}
      </div>
    </>
  );

  // System-recommended workers from the preview, keyed by agent peer id.
  const suggestedByPeer = useMemo(() => {
    const map = new Map<string, ChainPreviewSuggestedWorker>();
    for (const w of preview?.suggestedWorkers ?? []) {
      map.set(w.peerId, w);
    }
    return map;
  }, [preview?.suggestedWorkers]);

  // Auto-first: union plan assignees + suggested pool (backups for stall
  // reassign). Only runs until the owner manually toggles.
  useEffect(() => {
    if (!preview?.ok || selectionTouchedRef.current) return;
    const selectableIds = new Set(
      selectableCandidates.map((w) => w.card!.sourceAgentPeerId!),
    );
    const preferredIds = [
      ...new Set(
        (preview.subtasks ?? [])
          .map((s) => s.preferredWorkerPeerId)
          .filter((id): id is string => Boolean(id)),
      ),
    ].filter((id) => selectableIds.has(id));
    const suggestedSelectable = [...suggestedByPeer.keys()].filter((id) =>
      selectableIds.has(id),
    );
    const autoIds = [...new Set([...preferredIds, ...suggestedSelectable])];
    setSelectedPeerIds((prev) => {
      // Only adopt the system pick if the owner hasn't chosen anyone yet.
      if (prev.size > 0) return prev;
      // Same empty selection — keep prev so we don't loop on a new Set().
      if (autoIds.length === 0) return prev;
      return new Set(autoIds);
    });
  }, [preview, preview?.ok, preview?.subtasks, suggestedByPeer, selectableCandidates]);

  // Prune stale selections when the candidate list changes
  useEffect(() => {
    const validIds = new Set(
      selectableCandidates.map((w) => w.card!.sourceAgentPeerId!),
    );
    setSelectedPeerIds((prev) => {
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (validIds.has(id)) {
          next.add(id);
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [selectableCandidates]);

  const toggleWorker = useCallback((peerId: string) => {
    selectionTouchedRef.current = true;
    setSelectedPeerIds((prev) => {
      const next = new Set(prev);
      if (next.has(peerId)) next.delete(peerId);
      else next.add(peerId);
      return next;
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    void nodeService.chainGetDefaults({}).then((r) => {
      if (cancelled) return;
      setShowCostUi(r.defaults?.showCostUi === true);
      // Don't clobber a choice the user already made while defaults were loading.
      if (!iterationTouchedRef.current) {
        setIterationMaxRounds(r.defaults?.iterationMaxRounds ?? 1);
        setIterationJudgeMode(r.defaults?.iterationJudgeMode ?? "llm");
        setExtendMaxStepsPerRound(r.defaults?.extendMaxStepsPerRound ?? 2);
      }
      if (!assignmentModeTouchedRef.current) {
        setAssignmentMode(r.defaults?.assignmentMode === "role" ? "role" : "skill");
      }
      if (!teamStrategyTouchedRef.current) {
        const sid = r.defaults?.teamStrategyId;
        if (
          sid === "balanced" ||
          sid === "fastest" ||
          sid === "cheapest" ||
          sid === "highest-confidence" ||
          sid === "privacy-local" ||
          sid === "diverse-model"
        ) {
          setTeamStrategyId(sid);
        }
      }
      if (!assignerSelectionTouchedRef.current) {
        setAssignerSelection(
          r.defaults?.assignerSelection === "best_capable" ? "best_capable" : "local",
        );
      }
      setDefaultsReady(true);
    }).catch(() => {
      if (!cancelled) setDefaultsReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [nodeService]);

  useEffect(() => {
    if (!defaultsReady) return;
    if (readiness.skipPreview) {
      setLoading(false);
      setPreview(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void nodeService
      .chainPreviewGoal({
        goal,
        templateId,
        allowLlm: true,
        assignmentMode,
        teamStrategyId,
        assignerSelection: assignerPeerId.trim() ? "local" : assignerSelection,
      })
      .then((result) => {
        if (!cancelled) setPreview(result);
      })
      .catch((err) => {
        if (!cancelled) {
          setPreview({ ok: false, subtasks: [], reason: String(err) });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [goal, nodeService, templateId, assignmentMode, teamStrategyId, assignerSelection, assignerPeerId, defaultsReady, readiness.skipPreview]);

  const hasWorkers = useMemo(
    () => Boolean(preview?.ok && preview.subtasks.some((s) => s.workerCount > 0)),
    [preview],
  );
  const noWorkers =
    Boolean(preview?.ok && preview.subtasks.length > 0) && !hasWorkers;

  // Display order: same rules for You and peers — suggested/score, then
  // online, then card health. Cap to 8, but always keep You visible when
  // Join is on (may still be unselectable if the engine is down).
  const displayCandidates = useMemo(() => {
    const order = { ready: 0, stale: 1, missing: 2, blocked: 3 };
    const onlineRank = (s: string) => (s === "online" ? 0 : s === "unknown" ? 1 : 2);
    const withScore = workerCandidates.map((w) => {
      const peerId = w.card?.sourceAgentPeerId;
      const suggested = peerId ? suggestedByPeer.get(peerId) : undefined;
      return {
        ...w,
        peerId,
        suggested,
        healthOrder: order[w.health.cardStatus] ?? 9,
        onlineOrder: onlineRank(w.health.onlineStatus),
      };
    });
    withScore.sort((a, b) => {
      const aSuggested = a.suggested ? 1 : 0;
      const bSuggested = b.suggested ? 1 : 0;
      if (aSuggested !== bSuggested) return bSuggested - aSuggested;
      if (a.suggested && b.suggested) {
        return (b.suggested.score ?? 0) - (a.suggested.score ?? 0);
      }
      if (a.onlineOrder !== b.onlineOrder) return a.onlineOrder - b.onlineOrder;
      return a.healthOrder - b.healthOrder;
    });
    const capped = withScore.slice(0, 8);
    const self = withScore.find((w) => w.isSelf);
    if (self && capped.length > 0 && !capped.some((w) => w.isSelf)) {
      capped[capped.length - 1] = self;
      // Re-sort so You keeps score order among the final eight.
      capped.sort((a, b) => {
        const aSuggested = a.suggested ? 1 : 0;
        const bSuggested = b.suggested ? 1 : 0;
        if (aSuggested !== bSuggested) return bSuggested - aSuggested;
        if (a.suggested && b.suggested) {
          return (b.suggested.score ?? 0) - (a.suggested.score ?? 0);
        }
        if (a.onlineOrder !== b.onlineOrder) return a.onlineOrder - b.onlineOrder;
        return a.healthOrder - b.healthOrder;
      });
    }
    return capped;
  }, [workerCandidates, suggestedByPeer]);

  const handleStart = useCallback(async () => {
    if (!localJoinEnabled || engineReady === false) return;
    if (!hasWorkers) {
      showToast(t("chains.start.noWorkersToast"), "error");
      return;
    }
    setStarting(true);
    try {
      const result: ChainStartFromGoalResult = await nodeService.chainStartFromGoal({
        goal,
        templateId,
        allowLlm: true,
        assignmentMode,
        teamStrategyId,
        inputDeliveryScope,
        iterationMaxRounds,
        iterationJudgeMode,
        extendMaxStepsPerRound,
        assignerPeerId: assignerPeerId.trim() || undefined,
        assignerSelection: assignerPeerId.trim() ? undefined : assignerSelection,
        preferredWorkerPeerIds:
          selectedPeerIds.size > 0 ? [...selectedPeerIds] : undefined,
        plannedSubtasks:
          preview?.ok && preview.subtasks.length > 0
            ? preview.subtasks.map((s) => ({
                subtaskId: s.subtaskId,
                depth: s.depth,
                requiredSkill: s.requiredSkill,
                requiredRole: s.requiredRole,
                objective: s.objective,
                requestedResult: s.requestedResult,
                constraints: s.constraints,
                dependsOn: s.dependsOn,
                costCeilingUsd: s.costCeilingUsd,
                deadlineAt: s.deadlineAt,
                preferredWorkerPeerId: s.preferredWorkerPeerId,
                createdAt: s.createdAt,
              }))
            : undefined,
        planWarnings: preview?.ok ? preview.planWarnings : undefined,
        criticality,
      });
      if (!result.ok) {
        const err =
          result.error === "no_workers"
            ? t("chains.start.noWorkersToast")
            : (result.error ?? t("chains.start.failed"));
        showToast(err, "error");
        return;
      }
      showToast(
        result.handedOff
          ? t("chains.start.handedOff")
          : t("chains.start.started"),
        "success",
      );
      if (result.chainId) onStarted?.(result.chainId);
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setStarting(false);
    }
  }, [assignmentMode, assignerPeerId, assignerSelection, criticality, engineReady, goal, hasWorkers, inputDeliveryScope, iterationMaxRounds, iterationJudgeMode, extendMaxStepsPerRound, localJoinEnabled, nodeService, onClose, onStarted, preview, selectedPeerIds, showToast, t, teamStrategyId, templateId]);

  const handleSaveRecipe = useCallback(async () => {
    setSavingRecipe(true);
    try {
      const result = await nodeService.chainSaveRecipe({
        label: recipeLabel.trim() || goal.slice(0, 48),
        goal,
        maxChainCostUsd: preview?.estimatedCostRange?.maxUsd,
      });
      if (!result.ok) {
        showToast(t("chains.recipes.saveFailed"), "error");
        return;
      }
      showToast(t("chains.recipes.saved"), "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setSavingRecipe(false);
    }
  }, [goal, nodeService, preview?.estimatedCostRange?.maxUsd, recipeLabel, showToast, t]);

  return (
    <div className="chain-start-dialog-backdrop" role="presentation" onClick={onClose}>
      <div
        className="chain-start-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="chain-start-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="chain-start-title">{t("chains.start.title")}</h3>
        <p className={`chain-start-goal${displayGoal ? " chain-start-goal--user" : ""}`}>
          {displayGoal ?? goal}
        </p>
        {attachments.length > 0 ? (
          <div className="chain-start-attachments" data-testid="chain-start-attachments">
            <p className="chain-start-attachments__title">{t("chains.start.attachmentsLabel")}</p>
            <ul className="chain-start-attachments__list">
              {attachments.map((att) => (
                <li key={att.relativePath} className="chain-start-attachments__item">
                  {att.label?.trim() ? (
                    <span className="chain-start-attachments__label">[{att.label.trim()}]</span>
                  ) : null}{" "}
                  <span>{att.fileName}</span>
                  <span className="chain-start-attachments__path">{att.relativePath}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <p className="chain-start-attachment-honesty" data-testid="chain-start-attachment-honesty">
          {t("chains.detail.attachmentHonesty")}
        </p>

        {loading ? (
          <p>{t("chains.loading")}</p>
        ) : readiness.skipPreview ? (
          <div className="chain-start-no-workers" data-testid="chain-start-no-workers">
            {noWorkersHelp}
            {readinessPanel}
          </div>
        ) : preview && !preview.ok ? (
          <>
            <p className="chain-start-error">{preview.reason ?? t("chains.start.previewFailed")}</p>
            {readiness.blocked ? readinessPanel : null}
          </>
        ) : preview ? (
          <>
            {showCostUi && preview.estimatedCostRange ? (
              <p className="chain-start-cost">
                {t("chains.start.costRange", {
                  min: preview.estimatedCostRange.minUsd.toFixed(2),
                  max: preview.estimatedCostRange.maxUsd.toFixed(2),
                })}
              </p>
            ) : null}
            <ul className="chain-start-subtasks">
              {preview.subtasks.map((s) => {
                const assigneePeerId = s.preferredWorkerPeerId;
                const assigneeCandidate = assigneePeerId
                  ? workerCandidates.find((w) => w.card?.sourceAgentPeerId === assigneePeerId)
                  : undefined;
                const assigneeSuggested = assigneePeerId
                  ? suggestedByPeer.get(assigneePeerId)
                  : undefined;
                const assigneeLabel = assigneeCandidate?.isSelf
                  ? t("chains.start.youLabel")
                  : (assigneeCandidate?.bond.displayName
                    ?? assigneeCandidate?.card?.displayName
                    ?? assigneeSuggested?.summary?.split(":")[0]?.trim()
                    ?? (assigneePeerId ? assigneePeerId.slice(0, 12) : undefined));
                return (
                  <li key={s.subtaskId}>
                    <strong>{s.requiredSkill}</strong>
                    <span>{s.objective}</span>
                    <span className="chain-start-workers">
                      {t("chains.start.workerCount", { count: s.workerCount })}
                    </span>
                    {assigneeLabel ? (
                      <span className="chain-start-assignee">
                        {t("chains.start.assignee", { name: assigneeLabel })}
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>

            {/* Team workers — system auto-picks the best matches (auto-first);
                the owner only narrows the pool if they want to. */}
            {workerCandidates.length > 0 ? (
              <div className="chain-workers">
                <div className="chain-workers__header">
                  <h4 className="chain-workers__title">{t("chains.start.selectTeamTitle")}</h4>
                  <span className="chain-workers__selected-count">
                    {t("chains.start.selectTeamCount", {
                      selected: selectedPeerIds.size,
                      selectable: selectableCandidates.length,
                    })}
                  </span>
                </div>
                <p className="chain-workers__desc">{t("chains.start.selectTeamDesc")}</p>
                <ul className="chain-workers__list">
                  {displayCandidates.map(({ bond, card, health, peerId, suggested, isSelf }) => {
                    const selectable = isTeamJobReady(card, health);
                    const checked = peerId ? selectedPeerIds.has(peerId) : false;
                    const offline = health.onlineStatus === "offline";
                    const displayName = isSelf
                      ? t("chains.start.youLabel")
                      : (bond.displayName ?? bond.libp2pPeerId?.slice(0, 10) ?? bond.peerOwnerId.slice(0, 10));
                    const cardClass = selectable
                      ? `chain-worker-card chain-worker-card--selectable${checked ? " chain-worker-card--selected" : ""}${suggested ? " chain-worker-card--suggested" : ""}${isSelf ? " chain-worker-card--self" : ""}`
                      : `chain-worker-card chain-worker-card--disabled${offline ? " chain-worker-card--offline" : ""}`;
                    return (
                      <li
                        key={isSelf ? "self" : bond.peerOwnerId}
                        className={cardClass}
                        onClick={selectable && peerId ? () => toggleWorker(peerId) : undefined}
                        role={selectable ? "checkbox" : undefined}
                        aria-checked={selectable ? checked : undefined}
                        aria-disabled={selectable ? undefined : true}
                        tabIndex={selectable ? 0 : undefined}
                        onKeyDown={
                          selectable && peerId
                            ? (e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  toggleWorker(peerId);
                                }
                              }
                            : undefined
                        }
                      >
                        <input
                          type="checkbox"
                          className="chain-worker-card__checkbox"
                          checked={checked}
                          disabled={!selectable}
                          onChange={peerId ? () => toggleWorker(peerId) : undefined}
                          aria-label={displayName}
                          onClick={(e) => e.stopPropagation()}
                        />
                        <div className="chain-worker-card__avatar">
                          {displayName.slice(0, 1).toUpperCase()}
                        </div>
                        <div className="chain-worker-card__info">
                          <span className="chain-worker-card__name">
                            {displayName}
                          </span>
                          <div className="chain-worker-card__meta">
                            <span
                              className={`chain-worker-card__online chain-worker-card__online--${health.onlineStatus}`}
                              title={t(`chains.start.reach${health.onlineStatus.charAt(0).toUpperCase() + health.onlineStatus.slice(1)}`)}
                              aria-label={t(`chains.start.reach${health.onlineStatus.charAt(0).toUpperCase() + health.onlineStatus.slice(1)}`)}
                            />
                            {suggested ? (
                              <span className="chain-worker-card__system-pick" title={suggested.summary}>
                                {t("chains.start.systemPick")}
                              </span>
                            ) : null}
                            {suggested?.availabilitySource === "lease" ? (
                              <span
                                className="chain-worker-card__avail chain-worker-card__avail--lease"
                                title={t("chains.start.availLeaseHint")}
                                data-testid="chain-worker-avail-lease"
                              >
                                {t("chains.start.availLease")}
                              </span>
                            ) : suggested?.availabilitySource === "legacy_probe" ? (
                              <span
                                className="chain-worker-card__avail chain-worker-card__avail--legacy"
                                title={t("chains.start.availLegacyHint")}
                                data-testid="chain-worker-avail-legacy"
                              >
                                {t("chains.start.availLegacy")}
                              </span>
                            ) : null}
                            {typeof suggested?.reliabilityLowerBound === "number" ? (
                              <span
                                className="chain-worker-card__reliability"
                                title={t("chains.start.reliabilityHint")}
                                data-testid="chain-worker-reliability"
                              >
                                {t("chains.start.reliabilityBadge", {
                                  pct: Math.round(suggested.reliabilityLowerBound * 100),
                                  samples: suggested.reliabilitySampleCount ?? 0,
                                })}
                              </span>
                            ) : null}
                            {typeof suggested?.reliabilityLowerBound === "number" &&
                            suggested.reliabilityFallbackLevel &&
                            suggested.reliabilityFallbackLevel !== "exact" ? (
                              <span
                                className="chain-worker-card__reliability chain-worker-card__reliability--sparse"
                                title={t("chains.start.reliabilityHint")}
                                data-testid="chain-worker-reliability-fallback"
                              >
                                {t("chains.start.reliabilitySparse", {
                                  level: t(
                                    `chains.start.reliabilityFallback.${suggested.reliabilityFallbackLevel}` as "chains.start.reliabilityFallback.prior",
                                  ),
                                  samples: suggested.reliabilitySampleCount ?? 0,
                                })}
                              </span>
                            ) : null}
                            {(suggested?.assignmentReasons ?? []).length > 0 ? (
                              <span
                                className="chain-worker-card__reasons"
                                title={t("chains.start.whyThisWorker")}
                                data-testid="chain-worker-assignment-reasons"
                              >
                                {(suggested?.assignmentReasons ?? []).map((code) => (
                                  <span key={code} className="chain-worker-card__reason">
                                    {t(
                                      `chains.start.assignmentReason.${code}` as "chains.start.assignmentReason.skill_exact",
                                    )}
                                  </span>
                                ))}
                              </span>
                            ) : null}
                            {suggested?.runtime ? (
                              <span className="chain-worker-card__tier">
                                {suggested.runtime}
                              </span>
                            ) : null}
                            <span className={`chain-worker-card__tier chain-worker-card__tier--${isSelf ? "self" : bond.level}`}>
                              {isSelf ? t("chains.start.youTier") : bond.level}
                            </span>
                            <span className={`chain-bond-health chain-bond-health--${health.cardStatus}`}>
                              {health.cardStatus === "ready" ? "✓" : health.cardStatus === "stale" ? "⏳" : "?"}
                              {" "}
                              {t(`chains.start.contact${health.cardStatus.charAt(0).toUpperCase() + health.cardStatus.slice(1)}`)}
                            </span>
                            {offline ? (
                              <span className="chain-worker-card__offline-reason">
                                {isSelf && health.engineReady === false
                                  ? t("chains.start.engineOfflineReason")
                                  : t("chains.start.offlineReason")}
                              </span>
                            ) : null}
                            {!selectable && !offline && health.engineReady === false ? (
                              <span className="chain-worker-card__offline-reason">
                                {t("chains.start.engineOfflineReason")}
                              </span>
                            ) : null}
                            {!selectable && !offline && health.engineReady !== false && !health.optIn ? (
                              <span className="chain-worker-card__offline-reason">
                                {t("chains.start.notOptedInReason")}
                              </span>
                            ) : null}
                            {suggested ? (
                              <span className="chain-worker-card__score" title={suggested.summary}>
                                {t("chains.start.matchScore", { score: suggested.score.toFixed(2) })}
                              </span>
                            ) : null}
                            {suggested && suggested.matchedSubtaskIds.length > 0 ? (
                              <span className="chain-worker-card__matches">
                                {t("chains.start.matchedSteps", { count: suggested.matchedSubtaskIds.length })}
                              </span>
                            ) : null}
                          </div>
                          <AgentNetworkSkillsPreview card={card} compact />
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <p className="chain-workers__preview-note">{t("chains.start.selectTeamPreviewNote")}</p>
              </div>
            ) : null}

            {noWorkers ? (
              <div className="chain-start-no-workers" data-testid="chain-start-no-workers">
                {noWorkersHelp}
                {readinessPanel}
              </div>
            ) : (preview.diagnostics ?? []).length > 0 ? (
              <ul className="chain-start-diagnostics">
                {preview.diagnostics!.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            ) : null}

            {(preview.planWarnings ?? []).length > 0 ? (
              <div
                className={
                  preview.planWarnings!.some((w) => w.code === "no_role_peers")
                    ? "chain-start-plan-warnings chain-start-plan-warnings--emphasize"
                    : "chain-start-plan-warnings"
                }
                data-testid="chain-start-plan-warnings"
              >
                {preview.planWarnings!.some((w) => w.code === "no_role_peers") ? (
                  <p className="chain-start-plan-warnings__lead" data-testid="chain-start-no-role-peers-lead">
                    {t(
                      "chains.start.noRolePeersLead",
                      "Peers need collaboration roles for role-based planning.",
                    )}
                  </p>
                ) : null}
                <ul>
                  {preview.planWarnings!.map((w, i) => (
                    <li
                      key={`${w.code}-${i}`}
                      className={
                        w.code === "no_role_peers"
                          ? "chain-start-plan-warnings__item--role"
                          : undefined
                      }
                      data-warning-code={w.code}
                    >
                      {w.message}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {/* Per-job settings — collapsed by default so the primary flow stays
                focused on goal + worker selection. Values are seeded from the
                node's global defaults (chainGetDefaults) and override on a
                per-launch basis, letting the owner tweak e.g. refinement
                rounds on a job-by-job basis. */}
            <div className="chain-start-job-settings">
              <button
                type="button"
                className="chain-start-job-settings__toggle"
                aria-expanded={showJobSettings}
                onClick={() => setShowJobSettings((v) => !v)}
              >
                <span className="chain-start-job-settings__chevron">
                  {showJobSettings ? "▾" : "▸"}
                </span>
                {t("chains.start.jobSettingsTitle")}
              </button>
              {showJobSettings ? (
                <div className="chain-start-job-settings__body">
                  <label className="chain-start-iteration-label chain-start-row--toggle">
                    <span>{t("chains.start.assignerAutoLabel")}</span>
                    <input
                      type="checkbox"
                      checked={assignerSelection === "best_capable"}
                      onChange={(e) => {
                        assignerSelectionTouchedRef.current = true;
                        setAssignerSelection(e.target.checked ? "best_capable" : "local");
                      }}
                      disabled={starting || savingRecipe || Boolean(assignerPeerId.trim())}
                      data-testid="chain-start-assigner-auto"
                    />
                    <small className="chain-start-hint">
                      {t("chains.start.assignerAutoHint")}
                    </small>
                  </label>
                  {preview?.suggestedAssignerReason && assignerSelection === "best_capable" ? (
                    <p className="chain-start-assigner-suggestion" data-testid="chain-start-assigner-suggestion">
                      <strong>{t("chains.start.suggestedAssigner")}:</strong>{" "}
                      {preview.suggestedAssignerReason}
                    </p>
                  ) : null}
                  {(iterationMaxRounds ?? 1) > 1 ? (
                    <p className="chain-start-iteration-hint" data-testid="chain-start-iteration-hint">
                      {iterationJudgeMode === "owner"
                        ? t("chains.start.iterationPreviewOwner")
                        : t("chains.start.iterationPreviewAuto")}
                    </p>
                  ) : null}
                  <label className="chain-start-iteration-label">
                    <span>{t("chains.start.assignerLabel")}</span>
                    <select
                      value={assignerPeerId}
                      onChange={(e) => setAssignerPeerId(e.target.value)}
                      disabled={starting || savingRecipe}
                      data-testid="chain-start-assigner"
                    >
                      <option value="">{t("chains.start.assignerThisNode")}</option>
                      {assignerCandidates.map((w) => {
                        const peerId = w.card!.sourceAgentPeerId!;
                        const name =
                          w.bond.displayName ??
                          w.bond.libp2pPeerId?.slice(0, 10) ??
                          peerId.slice(0, 12);
                        return (
                          <option key={peerId} value={peerId}>
                            {name}
                          </option>
                        );
                      })}
                    </select>
                    <small className="chain-start-hint">
                      {t("chains.start.assignerHint")}
                    </small>
                  </label>
                  <label className="chain-start-iteration-label">
                    <span>{t("chains.start.assignmentMode")}</span>
                    <select
                      value={assignmentMode}
                      onChange={(e) => {
                        assignmentModeTouchedRef.current = true;
                        setAssignmentMode(e.target.value === "role" ? "role" : "skill");
                      }}
                      disabled={starting || savingRecipe}
                      data-testid="chain-start-assignment-mode"
                    >
                      <option value="skill">{t("chains.start.assignmentModeSkill")}</option>
                      <option value="role">{t("chains.start.assignmentModeRole")}</option>
                    </select>
                    <small className="chain-start-hint">
                      {t("chains.start.assignmentModeHint")}
                    </small>
                  </label>
                  <label className="chain-start-iteration-label">
                    <span>{t("chains.start.teamStrategy")}</span>
                    <select
                      value={teamStrategyId}
                      onChange={(e) => {
                        teamStrategyTouchedRef.current = true;
                        setTeamStrategyId(e.target.value as ChainTeamStrategyId);
                      }}
                      disabled={starting || savingRecipe}
                      data-testid="chain-start-team-strategy"
                    >
                      {strategyPresets.map((p) => (
                        <option
                          key={p.id}
                          value={p.id}
                          title={t(`chains.strategy.hint.${p.id}` as "chains.strategy.hint.balanced")}
                        >
                          {t(`chains.strategy.${p.id}` as "chains.strategy.balanced")}
                        </option>
                      ))}
                    </select>
                    <small className="chain-start-hint">
                      {t("chains.start.teamStrategyHint")}
                    </small>
                    <small className="chain-start-hint chain-start-hint--muted">
                      {t("chains.start.teamStrategyWireHonesty")}
                    </small>
                  </label>
                  <label className="chain-start-iteration-label">
                    <span>{t("chains.start.inputDeliveryScope")}</span>
                    <select
                      value={inputDeliveryScope}
                      onChange={(e) =>
                        setInputDeliveryScope(e.target.value === "all" ? "all" : "referenced")
                      }
                      disabled={starting || savingRecipe}
                      data-testid="chain-start-input-delivery-scope"
                    >
                      <option value="referenced">
                        {t("chains.start.inputDeliveryScopeReferenced")}
                      </option>
                      <option value="all">{t("chains.start.inputDeliveryScopeAll")}</option>
                    </select>
                    <small className="chain-start-hint">
                      {t("chains.start.inputDeliveryScopeHint")}
                    </small>
                  </label>
                  <label className="chain-start-iteration-label">
                    <span>{t("chains.start.iterationMaxRounds")}</span>
                    <select
                      value={iterationMaxRounds}
                      onChange={(e) => {
                        iterationTouchedRef.current = true;
                        setIterationMaxRounds(Number(e.target.value));
                      }}
                      disabled={starting || savingRecipe}
                      data-testid="chain-start-iteration-rounds"
                    >
                      <option value={1}>{t("chains.start.iterationRounds1")}</option>
                      <option value={2}>{t("chains.start.iterationRounds2")}</option>
                      <option value={3}>{t("chains.start.iterationRounds3")}</option>
                      <option value={5}>5</option>
                      <option value={10}>10</option>
                      <option value={24}>24</option>
                      <option value={48}>48</option>
                    </select>
                  </label>
                  <label className="chain-start-iteration-label">
                    <span>{t("chains.start.iterationJudge")}</span>
                    <select
                      value={iterationJudgeMode}
                      onChange={(e) => {
                        iterationTouchedRef.current = true;
                        setIterationJudgeMode(
                          e.target.value as "llm" | "always_stop" | "owner",
                        );
                      }}
                      disabled={starting || savingRecipe}
                    >
                      <option value="llm">{t("chains.start.iterationJudgeLlm")}</option>
                      <option value="owner">{t("chains.start.iterationJudgeOwner")}</option>
                      <option value="always_stop">
                        {t("chains.start.iterationJudgeAlwaysStop")}
                      </option>
                    </select>
                    <small className="chain-start-hint">
                      {t("chains.start.iterationJudgeHint")}
                    </small>
                  </label>
                  <label className="chain-start-iteration-label">
                    <span>{t("chains.start.extendMaxSteps")}</span>
                    <input
                      type="number"
                      min={0}
                      max={5}
                      value={extendMaxStepsPerRound}
                      onChange={(e) => {
                        iterationTouchedRef.current = true;
                        setExtendMaxStepsPerRound(
                          Math.max(0, Math.min(5, Number(e.target.value) || 0)),
                        );
                      }}
                      disabled={starting || savingRecipe}
                    />
                    <small className="chain-start-hint">
                      {t("chains.start.extendMaxStepsHint")}
                    </small>
                  </label>
                  <label className="chain-start-iteration-label chain-start-iteration-label--toggle">
                    <span>{t("chains.start.showCostUi")}</span>
                    <input
                      type="checkbox"
                      checked={showCostUi}
                      onChange={(e) => {
                        iterationTouchedRef.current = true;
                        setShowCostUi(e.target.checked);
                      }}
                      disabled={starting || savingRecipe}
                    />
                    <small className="chain-start-hint">
                      {t("chains.start.showCostUiHint")}
                    </small>
                  </label>
                  <label className="chain-start-iteration-label chain-start-iteration-label--toggle">
                    <span>{t("chains.start.criticality")}</span>
                    <input
                      type="checkbox"
                      checked={criticality === "high"}
                      onChange={(e) => {
                        setCriticality(e.target.checked ? "high" : "normal");
                      }}
                      disabled={starting || savingRecipe}
                      data-testid="chain-start-criticality"
                    />
                    <small className="chain-start-hint">
                      {t("chains.start.criticalityHint")}
                    </small>
                  </label>
                </div>
              ) : null}
            </div>
            <label className="chain-start-recipe-label">
              <span>{t("chains.recipes.labelPlaceholder")}</span>
              <input
                type="text"
                value={recipeLabel}
                onChange={(e) => setRecipeLabel(e.target.value)}
                placeholder={goal.slice(0, 48)}
                disabled={starting || savingRecipe}
              />
            </label>
          </>
        ) : null}

        <div className="chain-start-actions">
          <button type="button" className="secondary" onClick={onClose} disabled={starting || savingRecipe}>
            {t("chains.start.cancel")}
          </button>
          {preview?.ok ? (
            <button
              type="button"
              className="secondary"
              onClick={() => void handleSaveRecipe()}
              disabled={loading || starting || savingRecipe}
            >
              {savingRecipe ? t("chains.recipes.saving") : t("chains.recipes.save")}
            </button>
          ) : null}
          <button
            type="button"
            className="primary"
            data-testid="chain-start-confirm"
            onClick={() => void handleStart()}
            disabled={
              loading ||
              starting ||
              savingRecipe ||
              !localJoinEnabled ||
              engineReady === false ||
              !preview?.ok ||
              preview.subtasks.length === 0 ||
              !hasWorkers
            }
            title={
              !localJoinEnabled || engineReady === false
                ? t("chains.readiness.title")
                : !hasWorkers
                  ? t("chains.start.noWorkersTitle")
                  : undefined
            }
          >
            {starting ? t("chains.start.starting") : t("chains.start.confirm")}
          </button>
        </div>
      </div>
    </div>
  );
}
