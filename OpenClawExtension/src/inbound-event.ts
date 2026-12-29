import type { OpenClawConfig } from "openclaw/plugin-sdk/config-contracts";
import { composeEnvoyMeshGroupSystemPrompt } from "./context-compose.js";
import { sendBridgeMessage } from "./bridge-client.js";
import { setPendingCorrelationId, takePendingCorrelationId } from "./channel.js";
import { rememberMeshPeer, resolveMeshReplyPeerId } from "./peer-routing.js";
import { getEnvoymeshRuntime } from "./runtime.js";
import { buildEnvoymeshInboundSessionKey } from "./session-key.js";
import { beginEnvoymeshTurn, restrictedAgentId } from "./turn-control.js";
import type { EnvoymeshInboundMessage, ResolvedEnvoymeshAccount } from "./types.js";

const CHANNEL_ID = "envoymesh";
const FILE_REPLY = "Here's your file.";

type EnvoymeshChannelLog = {
  info?: (message: string) => void;
  warn?: (message: string) => void;
  error?: (message: string) => void;
};

function resolveEnvoymeshInboundRoute(params: {
  cfg: OpenClawConfig;
  account: ResolvedEnvoymeshAccount;
  ownerId: string;
  restricted?: boolean;
  session?: string;
}) {
  const rt = getEnvoymeshRuntime();
  const route = rt.channel.routing.resolveAgentRoute({
    cfg: params.cfg,
    channel: CHANNEL_ID,
    accountId: params.account.accountId,
    peer: {
      kind: "direct",
      id: params.ownerId,
    },
  });
  const agentId = params.restricted ? restrictedAgentId(params.cfg) : route.agentId;
  const isolated = params.restricted || params.session;
  return {
    rt,
    route,
    agentId,
    sessionKey: buildEnvoymeshInboundSessionKey({
      agentId,
      accountId: params.account.accountId,
      ownerId: isolated ? (params.session ?? `${params.ownerId}-guest`) : params.ownerId,
      identityLinks: isolated ? undefined : params.cfg.session?.identityLinks,
    }),
  };
}

async function deliverEnvoymeshReply(params: {
  account: ResolvedEnvoymeshAccount;
  replyPeerId: string;
  fromOwnerId: string;
  payload: { text?: string; body?: string };
}): Promise<{ visibleReplySent: boolean }> {
  const text = params.payload.text ?? params.payload.body;
  if (!text?.trim()) {
    return { visibleReplySent: false };
  }
  const correlationId =
    takePendingCorrelationId(params.fromOwnerId) ??
    takePendingCorrelationId(params.replyPeerId);
  const resolvedTo = resolveMeshReplyPeerId(params.replyPeerId);
  const bridgeTo = resolvedTo.startsWith("envoy_") ? resolvedTo : params.fromOwnerId;
  if (!correlationId && !resolvedTo.startsWith("envoy_")) {
    throw new Error(
      `Cannot route EnvoyMesh reply: missing peer id for target "${params.replyPeerId}". ` +
        "Wait for an inbound P2P message first.",
    );
  }
  await sendBridgeMessage({
    bridgeUrl: params.account.bridgeUrl,
    bridgeSecret: params.account.bridgeSecret,
    to: bridgeTo,
    text,
    correlationId,
  });
  return { visibleReplySent: true };
}

export async function dispatchEnvoymeshInboundEvent(params: {
  account: ResolvedEnvoymeshAccount;
  msg: EnvoymeshInboundMessage;
  log?: EnvoymeshChannelLog;
}): Promise<null> {
  const isolated = Boolean(params.msg.restricted || params.msg.session);
  // Thread correlationId for sync ask() replies — key by ownerId and mesh peer id.
  if (params.msg.correlationId && !isolated) {
    console.log(`[envoymesh] dispatchInbound: storing cid=${params.msg.correlationId} for ownerId=${params.msg.fromOwnerId}`);
    setPendingCorrelationId(params.msg.fromOwnerId, params.msg.correlationId);
    if (params.msg.from?.trim()) {
      setPendingCorrelationId(params.msg.from.trim(), params.msg.correlationId);
    }
  }
  const rt = getEnvoymeshRuntime();
  const currentCfg = rt.config.current() as OpenClawConfig;
  const replyPeerId = params.msg.from || params.msg.fromOwnerId;
  if (params.msg.from && !params.msg.restricted) {
    rememberMeshPeer(params.msg.fromOwnerId, params.msg.from);
  }

  const resolved = resolveEnvoymeshInboundRoute({
    cfg: currentCfg,
    account: params.account,
    ownerId: params.msg.fromOwnerId,
    restricted: params.msg.restricted,
    session: params.msg.session,
  });
  const turn = beginEnvoymeshTurn(params.account, params.msg, resolved.sessionKey);
  const asking = Boolean(params.msg.correlationId);
  let replied = false;
  let attached = false;
  let blocks: string[] = [];

  try {
    await resolved.rt.channel.inbound.run({
      channel: CHANNEL_ID,
      accountId: params.account.accountId,
      raw: params.msg,
      adapter: {
        ingest: (msg) => ({
          id: `${params.account.accountId}:${msg.fromOwnerId}:${msg.messageId}`,
          timestamp: Date.now(),
          rawText: msg.text,
          textForAgent: msg.text,
          textForCommands: msg.restricted ? "" : msg.text,
          raw: msg,
        }),
        resolveTurn: async (input) => {
          const msgCtx = resolved.rt.channel.inbound.buildContext({
            channel: CHANNEL_ID,
            accountId: params.account.accountId,
            timestamp: input.timestamp,
            from: `envoymesh:${params.msg.fromOwnerId}`,
            sender: {
              id: params.msg.fromOwnerId,
              name: params.msg.fromName,
            },
            conversation: {
              kind: "direct",
              id: params.msg.fromOwnerId,
              label: params.msg.fromName || params.msg.fromOwnerId,
            },
            route: {
              agentId: resolved.agentId,
              accountId: params.account.accountId,
              routeSessionKey: resolved.sessionKey,
              dispatchSessionKey: resolved.sessionKey,
            },
            reply: {
              to: `envoymesh:${replyPeerId}`,
            },
            message: {
              rawBody: input.rawText,
              commandBody: input.textForCommands,
              bodyForAgent: input.textForAgent,
            },
            supplemental: (() => {
              const groupSystemPrompt = composeEnvoyMeshGroupSystemPrompt(params.msg);
              return groupSystemPrompt ? { groupSystemPrompt } : undefined;
            })(),
            ...(params.msg.restricted
              ? {
                  access: {
                    commands: {
                      authorized: false,
                      shouldBlockControlCommand: true,
                      useAccessGroups: true,
                      allowTextCommands: false,
                      authorizers: [],
                    },
                  },
                }
              : {}),
            extra: {
              meshPeerId: params.msg.from,
            },
          });
          const storePath = resolved.rt.channel.session.resolveStorePath(currentCfg.session?.store, {
            agentId: resolved.agentId,
          });
          return {
            cfg: currentCfg,
            channel: CHANNEL_ID,
            accountId: params.account.accountId,
            agentId: resolved.agentId,
            routeSessionKey: isolated ? resolved.sessionKey : resolved.route.sessionKey,
            replyOptions: turn.replyOptions,
            storePath,
            ctxPayload: msgCtx,
            recordInboundSession: resolved.rt.channel.session.recordInboundSession,
            dispatchReplyWithBufferedBlockDispatcher:
              resolved.rt.channel.reply.dispatchReplyWithBufferedBlockDispatcher,
            delivery: {
              preparePayload: async (payload, info) => {
                const media = payload.mediaUrls ?? (payload.mediaUrl ? [payload.mediaUrl] : []);
                if (media.length && !turn.aborted()) {
                  if (await turn.attach(media)) attached = true;
                }
                // Files travel with the reply on the node, so only text is delivered here.
                const { mediaUrl: _url, mediaUrls: _urls, ...rest } = payload;
                const notice = rest.isCompactionNotice || rest.isFallbackNotice || rest.isStatusNotice;
                if (asking && info.kind === "block" && !notice && rest.text?.trim()) blocks.push(rest.text.trim());
                if (asking && info.kind === "final" && blocks.length) {
                  const text = [...blocks, rest.text?.trim()].filter(Boolean).join("\n\n");
                  blocks = [];
                  return { ...rest, text };
                }
                return media.length ? rest : payload;
              },
              durable: (payload, info) => {
                if (isolated || turn.aborted()) return false;
                if (asking && (info.kind !== "final" || !payload.text?.trim())) return false;
                if (payload.text?.trim()) replied = true;
                return { to: replyPeerId };
              },
              deliver: async (payload, info) => {
                if (turn.aborted()) return { visibleReplySent: false };
                // Tool and partial output must not be taken as the answer.
                if (asking && info.kind !== "final") return { visibleReplySent: false };
                if (isolated) {
                  const text = payload.text;
                  if (!text?.trim() || replied) return { visibleReplySent: false };
                  replied = true;
                  await sendBridgeMessage({
                    bridgeUrl: params.account.bridgeUrl,
                    bridgeSecret: params.account.bridgeSecret,
                    to: replyPeerId,
                    text,
                    correlationId: params.msg.correlationId,
                  });
                  return { visibleReplySent: true };
                }
                return await deliverEnvoymeshReply({
                  account: params.account,
                  replyPeerId,
                  fromOwnerId: params.msg.fromOwnerId,
                  payload,
                });
              },
            },
            dispatcherOptions: {
              onReplyStart: () => {
                params.log?.info?.(`EnvoyMesh agent reply started for ${params.msg.fromOwnerId}`);
              },
            },
            record: {
              onRecordError: (err) => {
                params.log?.info?.(`EnvoyMesh session metadata update failed`, err);
              },
            },
          };
        },
      },
    });
    const fallback = blocks.join("\n\n") || (attached ? FILE_REPLY : "");
    if (asking && !replied && fallback && !turn.aborted()) {
      if (!isolated) {
        takePendingCorrelationId(params.msg.fromOwnerId);
        takePendingCorrelationId(replyPeerId);
      }
      await sendBridgeMessage({
        bridgeUrl: params.account.bridgeUrl,
        bridgeSecret: params.account.bridgeSecret,
        to: replyPeerId,
        text: fallback,
        correlationId: params.msg.correlationId,
      }).catch(() => undefined);
    }
  } catch (err) {
    if (!turn.aborted()) throw err;
  } finally {
    turn.end();
  }

  return null;
}
