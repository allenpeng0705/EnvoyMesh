/**
 * Process-level fatal vs soft-error policy for the home node.
 *
 * ≥3 recorded fatals in 5 minutes → `exit-for-supervisor` (see node-health).
 * Soft agent-install gaps (e.g. Claude Code SDK omitted from desktop bundles)
 * must not burn that budget — otherwise Tauri respawns and Social reconnects
 * in a loop while the mesh itself is fine.
 */

/** Messages that must not be recorded as fatal errors. */
export function isSoftExtAgentInstallError(message: string): boolean {
  return (
    message.includes("@anthropic-ai/claude-agent-sdk is not installed") ||
    message.includes("claudecode backend: @anthropic-ai/claude-agent-sdk")
  );
}

/**
 * Whether a process-level exception/rejection should count toward the
 * fatal-error budget. Soft install gaps return false.
 */
export function shouldRecordAsNodeFatal(reason: unknown): boolean {
  const message = reason instanceof Error ? reason.message : String(reason);
  return !isSoftExtAgentInstallError(message);
}
