import type { ChainRemoteOwnership } from "../chain-remote-reclaim.js";
import { asPeerWebSearchScope } from "./turn.js";

interface ChainOwnerLookup {
  getProfile(): { owner?: { ownerId?: string } } | null | undefined;
  getChainStore(): {
    getRuntime(chainId: string): unknown;
    getOwnership?(chainId: string): Record<string, unknown> | undefined;
  };
  getChainSideState(): {
    remoteOwnership?: Map<string, ChainRemoteOwnership>;
    iterationObservers?: Map<string, string>;
  };
  getDelegatedOwnership?(chainId: string): ChainRemoteOwnership | undefined;
}

/** True unless this node created the team job itself. */
export function isPeerChain(deps: ChainOwnerLookup, chainId: string): boolean {
  const side = deps.getChainSideState();
  const store = deps.getChainStore();
  const ownership = side?.remoteOwnership?.get(chainId)
    ?? (store?.getOwnership?.(chainId) as Partial<ChainRemoteOwnership> | undefined)
    ?? deps.getDelegatedOwnership?.(chainId);
  if (ownership?.creatorOwnerId) return ownership.creatorOwnerId !== deps.getProfile()?.owner?.ownerId;
  if (side?.iterationObservers?.has(chainId)) return true;
  return !store?.getRuntime?.(chainId);
}

export function withChainWebSearchScope<T>(deps: ChainOwnerLookup, chainId: string, run: () => T): T {
  return isPeerChain(deps, chainId) ? asPeerWebSearchScope(run, "team") : run();
}
