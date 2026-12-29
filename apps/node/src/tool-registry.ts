/**
 * Tool Registry for the AI Agent
 *
 * The agent uses tools to interact with the EnvoyMesh network.
 * Each tool maps to a mesh intent or local operation.
 *
 * Tool definitions are extensible: new intents automatically become available.
 */

import { buildAllLocalFilesList } from "./local-files.js";
import { randomUUID } from "node:crypto";
import { derivePeerId, signUnsignedEnvelope } from "@envoymesh/identity";
import { createAuditEvent } from "@envoymesh/local-store";
import { evaluatePolicy } from "@envoymesh/bonds";
import type { LocalTrustStore, LocalPeerDirectoryStore, LocalTaskStore } from "@envoymesh/local-store";
import type { EnvoyMesh } from "@envoymesh/network";
import {
  sendEnvelopeWithRetry,
  sendExpectReplyWithRetry,
} from "./chat-outbound-deliver.js";
import {
  createUnsignedEnvelope,
  createChatMessagePayload,
  createKnowledgeQueryPayload,
  createDiscoveryRequestPayload,
  parseDiscoveryResponsePayload,
  createBroadcastRequestPayload,
  createSocialIntroSyncPayload,
  createShareRequestPayload,
  type AgentCredential,
  type EnvoyIntent,
  type SocialIntroSyncPayload,
  type Sensitivity,
} from "@envoymesh/protocol";
import { PUBLISHED_LIB_CAPABILITY } from "./discovery-inbound.js";
import { runLibraryRequestShare } from "@envoymesh/api";
import type {
  BondRecord,
  DiscoverPublishedLibraryPeerResult,
  DocumentAutonomyPolicy,
  HumanProfile,
  LibraryItem,
  ProfileMediaPolicy,
} from "@envoymesh/api";
import {
  canAgentAutonomousShareGalleryPhoto,
  canAutonomousShareFile,
  friendMatchingGeoSearchTopics,
  friendMatchingGeoTagHashes,
  galleryPhotoShareSensitivity,
  getAgentCapabilityRoute,
  matchAgentCapabilityRoutes,
  resolveAgentCapabilityRouteById,
  resolveRegistryToolName,
} from "@envoymesh/api";
import { evaluateToolCallFirewall } from "@envoymesh/models";
import { MESH_OASIS_TOOLS, executeMeshOasisTool } from "./mesh-oasis-tools.js";

/**
 * Sensitivity ceiling for a tool.
 * Determines what bond level is needed to use the tool.
 */
export type ToolSensitivityCeiling = Sensitivity;

/**
 * Parameters for invoking a tool.
 */
export interface ToolParams {
  [key: string]: unknown;
}

/**
 * Result of a tool execution.
 *
 * `result` is optional on success (a note export can finish with no extra
 * body, and a file read adds `textContent` only for text). `error` is
 * optional on failure. Callers read the fields that are present. There is
 * no second schema that requires those fields.
 */
export interface ToolResult {
  ok: boolean;
  result?: unknown;
  error?: string;
  toolName: string;
  correlationId: string;
  latencyMs: number;
  /** True when the call was held for owner approval instead of executing. */
  approvalRequired?: boolean;
  /** Inbox / approval-queue item id when approvalRequired. */
  approvalItemId?: string;
}

/**
 * Definition of a tool in the registry.
 */
export interface ToolDefinition {
  /** Unique name of the tool */
  name: string;
  /** Human-readable description */
  description: string;
  /** JSON schema for parameters */
  paramSchema: Record<string, unknown>;
  /** Maximum sensitivity level this tool can handle */
  sensitivityCeiling: ToolSensitivityCeiling;
  /** Whether this tool requires owner approval before execution */
  requiresApproval: boolean;
  /** The mesh intent this tool maps to (if any) */
  intent?: EnvoyIntent;
  /** Whether this tool sends a mesh message */
  isMeshTool: boolean;
}

/**
 * Registry of available tools for the agent.
 */
export class ToolRegistry {
  private tools = new Map<string, ToolDefinition>();
  private readonly enableTrustIntroTools: boolean;

  constructor(enableTrustIntroTools = false) {
    this.enableTrustIntroTools = enableTrustIntroTools;
    this.registerDefaultTools();
  }

  /**
   * Register default tools that the agent can use.
   */
  private registerDefaultTools(): void {
    // Chat tools
    this.register({
      name: "chat.send",
      description: "Send a chat message to a contact",
      paramSchema: {
        type: "object",
        properties: {
          targetOwnerId: { type: "string", description: "The owner's ID of the recipient" },
          text: { type: "string", description: "The message text" },
        },
        required: ["targetOwnerId", "text"],
      },
      sensitivityCeiling: "friends",
      requiresApproval: true,
      intent: "chat.message",
      isMeshTool: true,
    });

    // Knowledge tools
    this.register({
      name: "knowledge.query",
      description: "Query a contact's knowledge base",
      paramSchema: {
        type: "object",
        properties: {
          targetOwnerId: { type: "string", description: "The owner's ID of the peer to query" },
          query: { type: "string", description: "The knowledge query" },
          requestedSensitivity: { type: "string", enum: ["public", "friends", "trusted", "private"], description: "Requested sensitivity level" },
        },
        required: ["targetOwnerId", "query"],
      },
      sensitivityCeiling: "friends",
      requiresApproval: false, // Allowed for bonded contacts
      intent: "knowledge.query",
      isMeshTool: true,
    });

    // Discovery tools
    this.register({
      name: "discovery.search",
      description:
        "Send discovery.request to a bonded contact. Matches requestedCapabilities against their capability manifest (includes Profile About capability tags synced on save).",
      paramSchema: {
        type: "object",
        properties: {
          targetOwnerId: { type: "string", description: "Bonded contact owner id to query" },
          requestedTagHashes: { type: "array", items: { type: "string" }, description: "Topic / tag hashes to match" },
          requestedCapabilities: { type: "array", items: { type: "string" }, description: "Capabilities to match" },
          fileTitleQuery: { type: "string", description: "Published library title/path substring (FS-D)" },
          requestedContentHashPrefixes: {
            type: "array",
            items: { type: "string" },
            description: "Content hash prefixes (FS-D)",
          },
          maxResults: { type: "number", description: "Max matches per responder (default 5)" },
          timeoutMs: { type: "number", description: "RPC wait timeout (default 25000)" },
        },
        required: ["targetOwnerId"],
      },
      sensitivityCeiling: "public",
      requiresApproval: false,
      intent: "discovery.request",
      isMeshTool: true,
    });

    this.register({
      name: "mesh.market.search",
      description:
        "Search Envoy Market listings (local cache + mesh). Same path as the Market Browse tab.",
      paramSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "Keyword query (books, electronics, …)" },
          limit: { type: "number", description: "Max cards (default 10)" },
        },
      },
      sensitivityCeiling: "public",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.market.shortlist",
      description:
        "Search the market and return 2–3 ranked listings with short reasons (for “find a few options…”).",
      paramSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "What the user wants (e.g. book title, category)" },
          limit: { type: "number", description: "Shortlist size (default 3, max 5)" },
        },
        required: ["query"],
      },
      sensitivityCeiling: "public",
      requiresApproval: false,
      isMeshTool: false,
    });

    // Share tools
    this.register({
      name: "share.send",
      description: "Share a file with a contact",
      paramSchema: {
        type: "object",
        properties: {
          targetOwnerId: { type: "string", description: "The owner's ID of the recipient" },
          path: { type: "string", description: "Path to the file in the vault" },
          sensitivity: { type: "string", enum: ["public", "friends", "private"], description: "Sensitivity level" },
        },
        required: ["targetOwnerId", "path"],
      },
      sensitivityCeiling: "trusted",
      requiresApproval: true,
      intent: "share.request",
      isMeshTool: true,
    });

    // Bond tools
    this.register({
      name: "bond.send_hello",
      description: "Send a bond request to a peer",
      paramSchema: {
        type: "object",
        properties: {
          targetOwnerId: { type: "string", description: "The owner's ID of the target peer" },
          displayName: { type: "string", description: "Your display name" },
          message: { type: "string", description: "Introduction message" },
          interests: { type: "array", items: { type: "string" }, description: "Your interests" },
        },
        required: ["targetOwnerId", "displayName"],
      },
      sensitivityCeiling: "public",
      requiresApproval: false,
      intent: "bond.request",
      isMeshTool: true,
    });

    // Vault search (local, not mesh)
    this.register({
      name: "vault.search",
      description: "Search your local vault for documents",
      paramSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search query" },
          limit: { type: "number", description: "Maximum results" },
        },
        required: ["query"],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      intent: undefined, // Local operation, not mesh
      isMeshTool: false,
    });

    this.register({
      name: "mesh.library_list",
      description:
        "List vault documents only. Prefer mesh.files_list_all when the user asks to list their files or documents.",
      paramSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "Optional title or path substring filter" },
        },
        required: [],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.library_read",
      description:
        "Read a vault file only. Prefer mesh.files_read with source from mesh.files_list_all for user-facing reads.",
      paramSchema: {
        type: "object",
        properties: {
          relativePath: { type: "string", description: "Vault-relative path (from mesh.library_list)" },
          documentId: { type: "string", description: "Alternative: document id from mesh.library_list" },
          maxBytes: { type: "number", description: "Max bytes to read (default 5 MiB cap)" },
        },
        required: [],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.files_list_all",
      description:
        "List all of the user's local files in one view: EnvoyMesh vault plus OpenClaw workspace. Use this when the user asks to list, browse, or find their documents.",
      paramSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "Optional title or path substring filter across both locations" },
        },
        required: [],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.files_read",
      description:
        "Read a local file from vault or OpenClaw workspace. Use source + relativePath from mesh.files_list_all (source auto-detected when unambiguous).",
      paramSchema: {
        type: "object",
        properties: {
          source: { type: "string", enum: ["vault", "workspace"], description: "From mesh.files_list_all (optional if path is unique)" },
          relativePath: { type: "string", description: "Path from mesh.files_list_all" },
          documentId: { type: "string", description: "Vault only: document id from mesh.files_list_all" },
          maxBytes: { type: "number", description: "Max bytes to read (default 5 MiB cap)" },
        },
        required: [],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.library_discover",
      description:
        "Query bonded contacts for published library metadata (FS-D). Requires discoverPublishedLibrary hook from the runtime.",
      paramSchema: {
        type: "object",
        properties: {
          fileTitleQuery: { type: "string" },
          contentHashPrefix: { type: "string" },
          maxResultsPerPeer: { type: "number" },
          targetOwnerIds: { type: "array", items: { type: "string" }, description: "Optional subset of owner ids" },
        },
        required: [],
      },
      sensitivityCeiling: "friends",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.library_publish",
      description: "Publish or unpublish a vault document in the bonded discovery catalog (metadata only)",
      paramSchema: {
        type: "object",
        properties: {
          documentId: { type: "string", description: "Vault document id from mesh.library_list" },
          published: { type: "boolean", description: "true to publish, false to unpublish (default true)" },
        },
        required: ["documentId"],
      },
      sensitivityCeiling: "public",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.notes_create",
      description:
        "Create a Markdown note under vault notes/ (default private — use mesh.library_publish for mesh). Optional export to linked Obsidian / MCP when those connectors are configured.",
      paramSchema: {
        type: "object",
        properties: {
          filename: { type: "string", description: "Simple basename ending in .md (e.g. meeting-notes.md)" },
          content: { type: "string", description: "Markdown body" },
          subfolder: { type: "string", description: "Optional subfolder under notes/" },
          sensitivity: {
            type: "string",
            enum: ["public", "friends", "private"],
            description: "Default private",
          },
          exportToObsidian: {
            type: "boolean",
            description: "Also write to linked Obsidian (envoymesh-export/ or mirror-source)",
          },
          exportToMcp: {
            type: "boolean",
            description: "Also push via MCP write tool (requires write-back enabled)",
          },
        },
        required: ["filename", "content"],
      },
      sensitivityCeiling: "private",
      requiresApproval: true,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.notes_export_obsidian",
      description:
        "Export vault Markdown notes to a linked Obsidian vault (envoymesh-export/ by default; opt-in mirror-source for notes with linked-obsidian source frontmatter)",
      paramSchema: {
        type: "object",
        properties: {
          relativePaths: {
            type: "array",
            items: { type: "string" },
            description: "Vault-relative .md paths",
          },
          mode: {
            type: "string",
            enum: ["envoymesh-export", "mirror-source"],
            description: "Override export layout",
          },
          targetRootLabel: { type: "string", description: "Linked vault label when multiple roots exist" },
        },
        required: ["relativePaths"],
      },
      sensitivityCeiling: "private",
      requiresApproval: true,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.notes_export_mcp",
      description:
        "Push vault Markdown notes to the configured MCP write tool (requires MCP write-back enabled in Settings)",
      paramSchema: {
        type: "object",
        properties: {
          relativePaths: {
            type: "array",
            items: { type: "string" },
            description: "Vault-relative .md paths",
          },
        },
        required: ["relativePaths"],
      },
      sensitivityCeiling: "private",
      requiresApproval: true,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.share_profile_gallery_photo",
      description:
        "Share a profile gallery photo with a bonded contact (autonomous when Settings → AI profile media policy allows)",
      paramSchema: {
        type: "object",
        properties: {
          targetOwnerId: { type: "string", description: "Recipient owner id" },
          photoId: { type: "string", description: "Gallery photo id from your profile" },
          vaultRelativePath: { type: "string", description: "Alternative: gallery vault path" },
          summary: { type: "string", description: "Optional note for owner approval inbox" },
        },
        required: ["targetOwnerId"],
      },
      sensitivityCeiling: "friends",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.share_propose",
      description: "Propose sharing a vault file with a bonded contact (creates Inbox item for owner approval)",
      paramSchema: {
        type: "object",
        properties: {
          targetOwnerId: { type: "string", description: "Recipient owner id" },
          vaultRelativePath: { type: "string", description: "Vault-relative path of the file to share" },
          sensitivity: { type: "string", enum: ["public", "friends", "private"] },
          summary: { type: "string", description: "Optional note shown in Inbox" },
        },
        required: ["targetOwnerId", "vaultRelativePath"],
      },
      sensitivityCeiling: "friends",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.library_request_share",
      description:
        "After discovery, ask a bonded contact to share a published file via chat (metadata only — bytes require their share accept)",
      paramSchema: {
        type: "object",
        properties: {
          targetOwnerHint: { type: "string", description: "Bonded contact display name or owner id" },
          fileTitleQuery: { type: "string", description: "Title or path fragment to match in their published catalog" },
          relativePath: { type: "string" },
          contentHashPrefix: { type: "string" },
        },
        required: ["targetOwnerHint"],
      },
      sensitivityCeiling: "friends",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.transfer_status",
      description: "Get file transfer status by correlation id, or list active transfers when correlationId is omitted",
      paramSchema: {
        type: "object",
        properties: {
          correlationId: { type: "string", description: "Share / transfer correlation id" },
        },
        required: [],
      },
      sensitivityCeiling: "friends",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.share_list_pending",
      description: "List inbound share offers waiting in Inbox",
      paramSchema: { type: "object", properties: {}, required: [] },
      sensitivityCeiling: "friends",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.share_list_proposals",
      description: "List agent-proposed outbound shares awaiting owner approval",
      paramSchema: { type: "object", properties: {}, required: [] },
      sensitivityCeiling: "friends",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.library_export_ipfs",
      description:
        "Export a vault document to IPFS (Kubo, Helia, or shadow mode per externalPublish.ipfsExportEngine). Requires exportLibraryItemToIpfs and externalPublish.allowIpfs.",
      paramSchema: {
        type: "object",
        properties: {
          documentId: { type: "string", description: "Vault document id from mesh.library_list" },
        },
        required: ["documentId"],
      },
      sensitivityCeiling: "private",
      requiresApproval: true,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.library_verify_ipfs_gateway",
      description:
        "Fetch exported content from an allowlisted IPFS gateway and verify bytes match vault contentHash.",
      paramSchema: {
        type: "object",
        properties: {
          documentId: { type: "string" },
          gatewayUrl: { type: "string", description: "Optional gateway base; must be in allowlist" },
        },
        required: ["documentId"],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    // External agent management tools (Phase 9I)
    this.register({
      name: "mesh.list-external-sessions",
      description: "List all external agent sessions registered in the gateway",
      paramSchema: {
        type: "object",
        properties: {
          includeRevoked: { type: "boolean", description: "Include revoked agents" },
        },
        required: [],
      },
      sensitivityCeiling: "trusted",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.revoke-external-agent",
      description: "Revoke an external agent's access",
      paramSchema: {
        type: "object",
        properties: {
          agentId: { type: "string", description: "The agent's ID to revoke" },
        },
        required: ["agentId"],
      },
      sensitivityCeiling: "trusted",
      requiresApproval: true,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.list-external-agent-actions",
      description: "List recent actions performed by external agents",
      paramSchema: {
        type: "object",
        properties: {
          agentId: { type: "string", description: "Filter by agent ID (optional)" },
          limit: { type: "number", description: "Max entries (default 50)" },
        },
        required: [],
      },
      sensitivityCeiling: "trusted",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.get-external-agent",
      description: "Get details of a registered external agent",
      paramSchema: {
        type: "object",
        properties: {
          agentId: { type: "string", description: "The agent's ID" },
        },
        required: ["agentId"],
      },
      sensitivityCeiling: "trusted",
      requiresApproval: false,
      isMeshTool: false,
    });

    // Mode controller tools (Phase 9D)
    this.register({
      name: "mesh.set-mode",
      description: "Set the agent's operating mode (reactive or proactive)",
      paramSchema: {
        type: "object",
        properties: {
          mode: { type: "string", enum: ["reactive", "proactive"], description: "The operating mode" },
        },
        required: ["mode"],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.get-mode",
      description: "Get the agent's current operating mode and configuration",
      paramSchema: {
        type: "object",
        properties: {},
        required: [],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.set-contact-mode",
      description: "Set per-contact mode override (reactive, proactive, or default)",
      paramSchema: {
        type: "object",
        properties: {
          contactOwnerId: { type: "string", description: "The contact's owner ID" },
          mode: { type: "string", enum: ["reactive", "proactive"], description: "The mode for this contact" },
        },
        required: ["contactOwnerId", "mode"],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    // Style adapter tools (Phase 9F)
    this.register({
      name: "mesh.set-style",
      description: "Set the agent's writing style (tone, vocabulary, sentence length)",
      paramSchema: {
        type: "object",
        properties: {
          tone: { type: "string", enum: ["formal", "casual", "neutral"], description: "Writing tone" },
          vocabulary: { type: "array", items: { type: "string" }, description: "Preferred vocabulary words" },
          sentenceLength: { type: "number", description: "Target average sentence length" },
        },
        required: [],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.get-style",
      description: "Get the agent's current writing style profile",
      paramSchema: {
        type: "object",
        properties: {},
        required: [],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.set-contact-disclosure",
      description: "Configure whether to disclose the AI agent identity to a contact",
      paramSchema: {
        type: "object",
        properties: {
          contactOwnerId: { type: "string", description: "The contact's owner ID" },
          discloseAgent: { type: "boolean", description: "Whether to reveal the agent identity" },
          disclosureMessage: { type: "string", description: "Custom disclosure message" },
          customGreeting: { type: "string", description: "Custom greeting for this contact" },
        },
        required: ["contactOwnerId"],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.get-contact-disclosure",
      description: "Get the disclosure configuration for a contact",
      paramSchema: {
        type: "object",
        properties: {
          contactOwnerId: { type: "string", description: "The contact's owner ID" },
        },
        required: ["contactOwnerId"],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    // Trigger store tools (Phase 9G)
    this.register({
      name: "mesh.list-triggers",
      description: "List all proactive triggers (optional filter by type)",
      paramSchema: {
        type: "object",
        properties: {
          type: { type: "string", enum: ["time", "event", "topic"], description: "Filter by trigger type" },
        },
        required: [],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.add-trigger",
      description: "Add a new proactive trigger (time, event, or topic based)",
      paramSchema: {
        type: "object",
        properties: {
          name: { type: "string", description: "Trigger name" },
          triggerType: { type: "string", enum: ["time", "event", "topic"], description: "Type of trigger" },
          condition: { type: "object", description: "Trigger condition" },
          action: { type: "object", description: "Action to execute when triggered" },
          description: { type: "string", description: "Optional description" },
        },
        required: ["name", "triggerType", "condition", "action"],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.remove-trigger",
      description: "Remove a proactive trigger",
      paramSchema: {
        type: "object",
        properties: {
          triggerId: { type: "string", description: "The trigger ID to remove" },
        },
        required: ["triggerId"],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.update-trigger",
      description: "Update a proactive trigger (enable/disable, rename)",
      paramSchema: {
        type: "object",
        properties: {
          triggerId: { type: "string", description: "The trigger ID to update" },
          enabled: { type: "boolean", description: "Enable or disable the trigger" },
          name: { type: "string", description: "New name for the trigger" },
          description: { type: "string", description: "New description" },
        },
        required: ["triggerId"],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    // Approval queue tools (Phase 9H)
    this.register({
      name: "mesh.list-pending",
      description: "List all pending approval items (optionally filtered by contact)",
      paramSchema: {
        type: "object",
        properties: {
          contactOwnerId: { type: "string", description: "Filter by contact owner ID" },
        },
        required: [],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.approve",
      description: "Approve a pending action in the approval queue",
      paramSchema: {
        type: "object",
        properties: {
          itemId: { type: "string", description: "The approval item ID" },
          notes: { type: "string", description: "Optional notes" },
        },
        required: ["itemId"],
      },
      sensitivityCeiling: "private",
      requiresApproval: true,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.reject",
      description: "Reject a pending action in the approval queue",
      paramSchema: {
        type: "object",
        properties: {
          itemId: { type: "string", description: "The approval item ID" },
          notes: { type: "string", description: "Optional notes" },
        },
        required: ["itemId"],
      },
      sensitivityCeiling: "private",
      requiresApproval: true,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.reject-all",
      description: "Reject all pending approval items at once",
      paramSchema: {
        type: "object",
        properties: {
          notes: { type: "string", description: "Optional notes applied to all rejections" },
        },
        required: [],
      },
      sensitivityCeiling: "private",
      requiresApproval: true,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.agent_card.request",
      description: "Request a peer agent's Agent Card (cached on agent.card.response)",
      paramSchema: {
        type: "object",
        properties: {
          targetOwnerId: { type: "string", description: "Bonded peer owner id" },
        },
        required: ["targetOwnerId"],
      },
      sensitivityCeiling: "friends",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.get_agent_card",
      description: "Read a cached Agent Card for a bonded peer owner",
      paramSchema: {
        type: "object",
        properties: {
          ownerId: { type: "string", description: "Peer owner id" },
        },
        required: ["ownerId"],
      },
      sensitivityCeiling: "friends",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.list_agent_network_workers",
      description:
        "List eligible Agent Network workers (bonded + Join Agent Network), ranked for a capability. Soft specialty matching.",
      paramSchema: {
        type: "object",
        properties: {
          requiredSkill: {
            type: "string",
            description: "Capability tag to score against (default task.execute)",
          },
          limit: { type: "number", description: "Max workers to return (default 20)" },
        },
        required: [],
      },
      sensitivityCeiling: "friends",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.probe_peer",
      description:
        "Refresh a peer's Agent Card (optional request) and return Assigner roster factors: skills, freshness, context, spend, throughputTokensPerSec.",
      paramSchema: {
        type: "object",
        properties: {
          ownerId: { type: "string", description: "Peer owner id (preferred)" },
          peerId: { type: "string", description: "Agent peer id (alternative to ownerId)" },
          refresh: {
            type: "boolean",
            description: "When true, send agent.card.request before reading cache (default true)",
          },
        },
        required: [],
      },
      sensitivityCeiling: "friends",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.match_capability_route",
      description:
        "AI-only: rank EMP intent routes for a goal or capability ids (orchestration planner — not human discovery UI)",
      paramSchema: {
        type: "object",
        properties: {
          goal: { type: "string", description: "Natural-language task goal for keyword routing" },
          capabilityIds: {
            type: "array",
            items: { type: "string" },
            description: "Capability tags from discovery.response or Agent Card",
          },
          routeId: {
            type: "string",
            description: "When set, return a single route plan instead of ranking",
          },
          maxResults: { type: "number", description: "Max ranked routes (default 5)" },
        },
        required: [],
      },
      sensitivityCeiling: "public",
      requiresApproval: false,
      isMeshTool: false,
    });

    for (const tool of MESH_OASIS_TOOLS) this.register(tool);

    this.register({
      name: "mesh.capability_provider.start",
      description:
        "Start an in-process capability provider job: match route, execute mesh tool steps autonomously (EnvoyMesh-native — not bridge/RPC)",
      paramSchema: {
        type: "object",
        properties: {
          goal: { type: "string", description: "Task goal for route matching" },
          capabilityIds: {
            type: "array",
            items: { type: "string" },
            description: "Optional capability tags to narrow routing",
          },
          targetOwnerId: { type: "string", description: "Optional bonded peer owner id" },
        },
        required: ["goal"],
      },
      sensitivityCeiling: "friends",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.task.propose",
      description:
        "Send task.mandate + task.propose to a bonded peer agent. The peer will return a task.result envelope with typed Artifacts (text / file / structured) which can be retrieved with mesh.task.await_result.",
      paramSchema: {
        type: "object",
        properties: {
          targetOwnerId: { type: "string" },
          objective: { type: "string" },
          correlationId: { type: "string" },
        },
        required: ["targetOwnerId", "objective"],
      },
      sensitivityCeiling: "friends",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.task.cancel",
      description:
        "Send task.cancel to a bonded peer agent to terminate a running task. Requires owner approval (state-mutating). Idempotent: re-cancelling a cancelled task is a no-op.",
      paramSchema: {
        type: "object",
        properties: {
          targetOwnerId: { type: "string", description: "Bonded peer owner id" },
          taskId: { type: "string", description: "Task id returned from mesh.task.propose" },
          reason: { type: "string", description: "Optional human-readable reason" },
          correlationId: { type: "string" },
        },
        required: ["targetOwnerId", "taskId"],
      },
      sensitivityCeiling: "friends",
      requiresApproval: true,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.task.await_result",
      description:
        "Block until a task.result envelope arrives for the given taskId, then return the typed Artifacts (text / file / structured). Polls an in-process notifier keyed by taskId. Default timeout 30s.",
      paramSchema: {
        type: "object",
        properties: {
          taskId: { type: "string", description: "Task id to wait on" },
          timeoutMs: { type: "number", description: "Timeout in ms (default 30000)" },
          pollIntervalMs: { type: "number", description: "Poll interval in ms (default 1000)" },
        },
        required: ["taskId"],
      },
      sensitivityCeiling: "public",
      requiresApproval: false,
      isMeshTool: false,
    });

    // Phase 48A — MCP Tool Consumer.
    this.register({
      name: "mesh.mcp.list_tools",
      description:
        "List available tools from configured MCP (Model Context Protocol) servers. " +
        "Pass serverName to filter to one server. Returns tool names and descriptions.",
      paramSchema: {
        type: "object",
        properties: {
          serverName: { type: "string", description: "Optional: filter to one MCP server by name" },
        },
      },
      sensitivityCeiling: "public",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.mcp.call_tool",
      description:
        "Call a tool on a configured MCP server. Returns typed content items (text, file, structured). " +
        "Use mesh.mcp.list_tools first to discover available tools.",
      paramSchema: {
        type: "object",
        properties: {
          serverName: { type: "string", description: "MCP server name from node-config mcpConsumers" },
          toolName: { type: "string", description: "Tool name from mesh.mcp.list_tools" },
          arguments: { type: "object", description: "Tool arguments as key-value pairs" },
        },
        required: ["serverName", "toolName"],
      },
      sensitivityCeiling: "public",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.escalate",
      description: "Escalate a pending item with a reason (low confidence, emotional content, etc.)",
      paramSchema: {
        type: "object",
        properties: {
          itemId: { type: "string", description: "The approval item ID" },
          reason: { type: "string", enum: ["low_confidence", "emotional_content", "sensitive_topic", "high_cost", "manual"], description: "Reason for escalation" },
        },
        required: ["itemId", "reason"],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.list-all-approvals",
      description: "List all approval items regardless of status including approved, rejected, expired",
      paramSchema: {
        type: "object",
        properties: {},
        required: [],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    // Digest generator tools (Phase 9J)
    this.register({
      name: "mesh.get-digest",
      description: "Get the daily or weekly digest of agent activity",
      paramSchema: {
        type: "object",
        properties: {
          period: { type: "string", enum: ["daily", "weekly"], description: "Digest period (defaults to daily)" },
        },
        required: [],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.set-digest-schedule",
      description: "Configure the digest frequency and output directory",
      paramSchema: {
        type: "object",
        properties: {
          frequency: { type: "string", enum: ["daily", "weekly", "off"], description: "Digest frequency" },
          outputDir: { type: "string", description: "Output directory for saved digests" },
        },
        required: [],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.get-digest-config",
      description: "Get the current digest configuration and next scheduled time",
      paramSchema: {
        type: "object",
        properties: {},
        required: [],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    // Session manager tools (Phase 9E)
    this.register({
      name: "mesh.list-sessions",
      description: "List all active conversation sessions",
      paramSchema: {
        type: "object",
        properties: {},
        required: [],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.session-summary",
      description: "Get conversation summary for a contact",
      paramSchema: {
        type: "object",
        properties: {
          ownerId: { type: "string", description: "The contact's owner ID" },
        },
        required: ["ownerId"],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    this.register({
      name: "mesh.acknowledge-escalation",
      description: "Acknowledge and clear a pending escalation for a contact",
      paramSchema: {
        type: "object",
        properties: {
          ownerId: { type: "string", description: "The contact's owner ID" },
        },
        required: ["ownerId"],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    // Phase 28 — Mesh Intelligence Report
    this.register({
      name: "mesh.intelligence_report",
      description: "Generate a comprehensive AI analysis of your entire mesh — network health, trending topics, dormant bonds, reputation, and growth opportunities",
      paramSchema: {
        type: "object",
        properties: {},
        required: [],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    // Phase 23A+ — Discovery clustering tool
    this.register({
      name: "mesh.discover_cluster",
      description: "Broadcast discovery across the mesh, cluster results into group chat suggestions",
      paramSchema: {
        type: "object",
        properties: {
          seedTopics: { type: "array", items: { type: "string" }, description: "Topic keywords to seed discovery" },
          seedCapabilities: { type: "array", items: { type: "string" }, description: "Capability tags to seed discovery" },
        },
        required: [],
      },
      sensitivityCeiling: "public",
      requiresApproval: false,
      isMeshTool: false,
    });

    // Phase 23D — Chat RAG search tool
    this.register({
      name: "mesh.chat_rag_search",
      description: "Search local chat history for relevant past conversations",
      paramSchema: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search query to find in chat history" },
          ownerId: { type: "string", description: "Optional: filter to a specific contact's owner ID" },
          maxResults: { type: "number", description: "Maximum results to return (default: 5)" },
        },
        required: ["query"],
      },
      sensitivityCeiling: "private",
      requiresApproval: false,
      isMeshTool: false,
    });

    if (this.enableTrustIntroTools) {
      this.register({
        name: "mesh.intro.matching_context",
        description:
          "Return Trust-mode friend-matching preferences text plus a redacted owner profile summary for ranking intros",
        paramSchema: {
          type: "object",
          properties: {},
          required: [],
        },
        sensitivityCeiling: "private",
        requiresApproval: false,
        isMeshTool: false,
      });

      this.register({
        name: "mesh.intro.sync",
        description:
          "Send social.intro.sync to another authorized agent (Trust mode coordination — non-binding)",
        paramSchema: {
          type: "object",
          properties: {
            recipientAgentPeerId: { type: "string", description: "Libp2p peer id of the counterparty agent" },
            counterpartyOwnerId: { type: "string", description: "Owner id for bond/policy lookup" },
            introCorrelationId: { type: "string", description: "Correlation id shared across intro messages" },
            interest: {
              type: "string",
              enum: ["explore", "decline", "request-human-review", "withdraw"],
              description: "Coordination signal",
            },
            profileFragmentRefs: {
              type: "array",
              items: { type: "string" },
              description: "Opaque fragment refs when fragments are not inlined",
            },
            counterpartyOwnerIdHint: { type: "string", description: "Optional hint for the peer agent" },
            noteToCounterpartyAgent: { type: "string", description: "Short note for the peer agent" },
          },
          required: ["recipientAgentPeerId", "counterpartyOwnerId", "introCorrelationId", "interest"],
        },
        sensitivityCeiling: "friends",
        requiresApproval: false,
        intent: "social.intro.sync",
        isMeshTool: true,
      });

      this.register({
        name: "mesh.intro.broadcast_search",
        description:
          "Issue broadcast.request via relay mesh for capability/tag discovery (Trust-mode matching helper)",
        paramSchema: {
          type: "object",
          properties: {
            requestedCapabilities: {
              type: "array",
              items: { type: "string" },
              description: "Capability strings to match",
            },
            requestedTagHashes: {
              type: "array",
              items: { type: "string" },
              description: "Topic tag hashes to match",
            },
            ttl: { type: "number", description: "Relay hop TTL (default 1)" },
            maxResponses: { type: "number", description: "Max broadcast responses (default 10)" },
            timeoutMs: { type: "number", description: "Collection timeout ms" },
            requestedSensitivity: {
              type: "string",
              enum: ["public", "friends", "private"],
              description: "Sensitivity floor",
            },
            queryId: { type: "string", description: "Optional stable query id (default random UUID)" },
            relayPeerId: { type: "string", description: "libp2p relay peer id for broadcast fan-out" },
          },
          required: ["relayPeerId"],
        },
        sensitivityCeiling: "public",
        requiresApproval: false,
        intent: "broadcast.request",
        isMeshTool: true,
      });

      this.register({
        name: "mesh.intro.run_autopilot",
        description:
          "Run one Trust-mode friend-discovery pass (matching context + relay broadcast search). Requires friend autopilot enabled.",
        paramSchema: {
          type: "object",
          properties: {
            maxResponses: { type: "number", description: "Max broadcast responses (default 10)" },
          },
          required: [],
        },
        sensitivityCeiling: "friends",
        requiresApproval: true,
        isMeshTool: false,
      });
    }
  }

  /**
   * Register a new tool.
   */
  register(definition: ToolDefinition): void {
    this.tools.set(definition.name, definition);
  }

  /**
   * Get a tool by name.
   */
  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  /**
   * List all available tools.
   */
  listTools(): ToolDefinition[] {
    return Array.from(this.tools.values());
  }

  /**
   * Check if a tool exists.
   */
  has(name: string): boolean {
    return this.tools.has(name);
  }
}

/**
 * Context needed to execute a mesh tool.
 */
export interface MeshToolContext {
  trustStore: LocalTrustStore;
  peerDirectoryStore: LocalPeerDirectoryStore;
  taskStore: Pick<LocalTaskStore, "appendAuditEvent">;
  agentIdentity: {
    agentId: string;
    agentPeerId: string;
    privateKeyPem: string;
    publicKeyPem: string;
  };
  ownerIdentity: {
    ownerId: string;
  };
  agentCredential: AgentCredential;
  mesh?: EnvoyMesh; // Optional - may not be available in all contexts
  /** Trust-mode intro tooling — callers load prefs/profile from node config */
  trustIntro?: {
    trustModeEnabled: boolean;
    friendAutopilotEnabled?: boolean;
    friendMatchingPreferencesText?: string;
    friendMatchingPreferencesSigned?: import("@envoymesh/protocol").FriendMatchingPreferencesPayload;
    humanProfileSummary?: { displayName?: string; bio?: string };
    humanProfileLocation?: {
      discoveryLocation?: import("@envoymesh/protocol").DiscoveryLocation;
      discoveryLocationPrecision?: import("@envoymesh/protocol").DiscoveryLocationPrecision;
    };
  };
  recordFriendAutopilotPass?: (input: {
    ok: boolean;
    error?: string;
    trigger: "manual" | "scheduled";
    correlationId?: string;
  }) => Promise<void>;
  /** Optional FS-D hooks — populated when the agent runtime is wired to NodeService. */
  listLibraryItems?: (query?: string) => Promise<unknown>;
  marketSearch?: (params?: {
    query?: string;
    limit?: number;
  }) => Promise<{ cards: unknown[] }>;
  readLibraryItemContent?: (params: {
    relativePath: string;
    maxBytes?: number;
  }) => Promise<{
    contentBase64: string;
    mimeType: string;
    sizeBytes: number;
    truncated: boolean;
  }>;
  listOpenClawWorkspaceFiles?: (query?: string) => Promise<unknown>;
  readOpenClawWorkspaceFile?: (params: {
    relativePath: string;
    maxBytes?: number;
  }) => Promise<{
    contentBase64: string;
    mimeType: string;
    sizeBytes: number;
    truncated: boolean;
  }>;
  discoverPublishedLibrary?: (params: Record<string, unknown> | undefined) => Promise<unknown>;
  exportLibraryItemToIpfs?: (documentId: string) => Promise<unknown>;
  verifyLibraryItemIpfsGateway?: (params: {
    documentId: string;
    gatewayUrl?: string;
  }) => Promise<unknown>;
  setLibraryItemPublished?: (documentId: string, published: boolean) => Promise<void>;
  createNote?: (params: {
    filename: string;
    content: string;
    subfolder?: string;
    sensitivity?: "public" | "friends" | "private";
  }) => Promise<{ documentId: string; relativePath: string; sizeBytes: number }>;
  exportNotesToLinkedObsidian?: (params: {
    relativePaths: string[];
    targetRootLabel?: string;
    mode?: "envoymesh-export" | "mirror-source";
  }) => Promise<{ ok: boolean; exported: Array<{ from: string; to: string }>; reason?: string }>;
  exportNotesToMcp?: (params: {
    relativePaths: string[];
  }) => Promise<{
    ok: boolean;
    exported: Array<{ relativePath: string; externalId?: string }>;
    reason?: string;
  }>;
  submitAgentShareProposal?: (params: {
    targetOwnerId: string;
    vaultRelativePath: string;
    sensitivity: "public" | "friends" | "private";
    summary?: string;
  }) => Promise<unknown>;
  getBonds?: () => Promise<BondRecord[]>;
  sendChat?: (targetOwnerId: string, text: string) => Promise<import("@envoymesh/api").SendChatResult | void>;
  listActiveTransfers?: () => Promise<unknown>;
  getTransferStatus?: (correlationId: string) => Promise<unknown>;
  listPendingShareOffers?: () => Promise<unknown>;
  listAgentShareProposals?: () => Promise<unknown>;
  documentAutonomy?: DocumentAutonomyPolicy;
  profileMedia?: ProfileMediaPolicy;
  loadHumanProfile?: () => Promise<HumanProfile | undefined>;
  listPendingApprovals?: () => Promise<import("@envoymesh/api").PendingApprovalSummary[]>;
  approvePendingApproval?: (
    itemId: string,
    notes?: string,
  ) => Promise<import("@envoymesh/api").ApprovePendingApprovalResult>;
  rejectPendingApproval?: (
    itemId: string,
    notes?: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  requestAgentCard?: (targetOwnerId: string) => Promise<{ ok: boolean; error?: string }>;
  getAgentCard?: (ownerId: string) => Promise<import("@envoymesh/api").CachedAgentCardSummary | undefined>;
  listAgentCards?: () => Promise<import("@envoymesh/api").CachedAgentCardSummary[]>;
  /** Ranked Agent Network workers for Assigner roster / MCP. */
  listAgentNetworkWorkers?: (params?: {
    requiredSkill?: string;
    limit?: number;
  }) => Promise<
    Array<{
      peerId: string;
      ownerId?: string;
      displayName?: string;
      score: number;
      summary: string;
      profile?: import("@envoymesh/protocol").AgentNetworkProfile;
    }>
  >;
  /** Probe one peer's card + Assigner factors. */
  probeAgentNetworkPeer?: (params: {
    ownerId?: string;
    peerId?: string;
    refresh?: boolean;
  }) => Promise<{
    ok: boolean;
    error?: string;
    ownerId?: string;
    peerId?: string;
    displayName?: string;
    membership?: string[];
    profile?: import("@envoymesh/protocol").AgentNetworkProfile;
    score?: number;
    summary?: string;
  }>;
  getLocalCapabilityManifest?: () => Promise<{ capabilities: string[]; keywords: string[] } | undefined>;
  listBondedAgentCapabilities?: () => Promise<Array<{ ownerId: string; membership: string[] }>>;
  startCapabilityProviderJob?: (params: {
    goal: string;
    capabilityIds?: string[];
    targetOwnerId?: string;
  }) => Promise<{ jobId: string; correlationId: string }>;
  sendTaskPropose?: (params: {
    targetOwnerId: string;
    objective: string;
    correlationId?: string;
  }) => Promise<{ ok: boolean; result?: unknown; error?: string }>;
  sendTaskCancel?: (params: {
    targetOwnerId: string;
    taskId: string;
    reason?: string;
    correlationId?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  awaitTaskResult?: (params: {
    taskId: string;
    timeoutMs?: number;
    pollIntervalMs?: number;
  }) => Promise<{
    ok: boolean;
    result?: import("@envoymesh/protocol").TaskResultPayload;
    reason?: "timeout" | "missing-task" | "no-task-context";
  }>;
  shareFile?: (params: {
    targetOwnerId: string;
    vaultRelativePath: string;
    sensitivity: "public" | "friends" | "private";
  }) => Promise<void>;
  /**
   * When true, tools with `requiresApproval` may run (owner-trusted surfaces:
   * posture workers, execute-after-approve). When false/undefined, those tools
   * are blocked or enqueued via {@link enqueueToolApproval}.
   */
  approvalGranted?: boolean;
  /**
   * Queue a tool call for owner approval. Used when the firewall returns
   * `approval_required` and an approval queue is available.
   */
  enqueueToolApproval?: (input: {
    toolName: string;
    params: Record<string, unknown>;
    reason: string;
  }) => Promise<{ ok: true; itemId: string } | { ok: false; error: string }>;
  /** Phase 48A — MCP Tool Consumer. Undefined if no consumers configured. */
  mcpConsumerManager?: import("./mcp-client-adapter.js").McpConsumerManager;
  /** Phase 69A — local report tools wired through executeTool (not JSON-RPC only). */
  generateIntelligenceReport?: () => Promise<string>;
  discoverAndCluster?: (params: {
    seedTopics?: string[];
    seedCapabilities?: string[];
  }) => Promise<string>;
  /** Phase 69D0 — “what did you do?” digest from Activity. */
  getDigest?: (params: {
    period?: "daily" | "weekly";
  }) => Promise<{
    ok: boolean;
    period: string;
    summaryText?: string;
    headlines?: string[];
    digest?: unknown;
    error?: string;
  }>;
  getDigestConfig?: () => Promise<{
    ok: boolean;
    config: unknown;
    nextScheduledAt?: string;
  }>;
}

/**
 * Execute a tool by name with parameters.
 */
export async function executeTool(
  toolName: string,
  rawParams: ToolParams,
  context: MeshToolContext,
  vaultSearchFn?: (query: string, limit?: number) => Promise<unknown>,
): Promise<ToolResult> {
  const resolvedToolName = resolveRegistryToolName(toolName);
  const registry = new ToolRegistry(context.trustIntro?.trustModeEnabled ?? false);
  const tool = registry.get(resolvedToolName);

  if (!tool) {
    return {
      ok: false,
      error: `Unknown tool: ${toolName}`,
      toolName,
      correlationId: randomUUID(),
      latencyMs: 0,
    };
  }

  // Dispatch and audit use the canonical registry name (aliases already resolved).
  toolName = resolvedToolName;

  const correlationId = randomUUID();
  const startTime = Date.now();

  // Prompt/catalog often omits displayName; fill from owner profile for bond.hello.
  const normalizedParams: ToolParams =
    toolName === "bond.send_hello" &&
    (typeof rawParams.displayName !== "string" || !String(rawParams.displayName).trim())
      ? {
          ...rawParams,
          displayName:
            context.trustIntro?.humanProfileSummary?.displayName?.trim() || "Envoy user",
        }
      : rawParams;

  const firewall = evaluateToolCallFirewall({
    tool: {
      name: tool.name,
      paramSchema: tool.paramSchema,
      sensitivityCeiling: tool.sensitivityCeiling,
      requiresApproval: tool.requiresApproval,
    },
    params: normalizedParams,
    approvalGranted: context.approvalGranted === true,
  });
  if (!firewall.ok) {
    if (firewall.action === "approval_required") {
      if (context.enqueueToolApproval) {
        const queued = await context.enqueueToolApproval({
          toolName,
          params: firewall.params,
          reason: firewall.reason,
        });
        if (queued.ok) {
          await context.taskStore.appendAuditEvent(
            createAuditEvent({
              type: "tool.called",
              intent: tool.intent,
              messageId: correlationId,
              remotePeerId:
                typeof firewall.params.targetOwnerId === "string"
                  ? firewall.params.targetOwnerId
                  : "local",
              direction: tool.isMeshTool ? "outbound" : "local",
              verificationStatus: "verified",
              latencyMs: Date.now() - startTime,
              outcome: "record",
              summary: `tool call queued for approval: ${toolName} (${queued.itemId})`,
              createdAt: new Date().toISOString(),
            }),
          );
          return {
            ok: false,
            error: firewall.reason,
            toolName,
            correlationId,
            latencyMs: Date.now() - startTime,
            approvalRequired: true,
            approvalItemId: queued.itemId,
          };
        }
        await context.taskStore.appendAuditEvent(
          createAuditEvent({
            type: "tool.called",
            intent: tool.intent,
            messageId: correlationId,
            remotePeerId:
              typeof rawParams.targetOwnerId === "string" ? rawParams.targetOwnerId : "local",
            direction: tool.isMeshTool ? "outbound" : "local",
            verificationStatus: "verified",
            latencyMs: Date.now() - startTime,
            outcome: "deny",
            summary: `tool call approval enqueue failed: ${toolName}: ${queued.error}`,
            createdAt: new Date().toISOString(),
          }),
        );
        return {
          ok: false,
          error: `tool_arg_approval: ${toolName} requires owner approval (enqueue failed: ${queued.error})`,
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
          approvalRequired: true,
        };
      }
    }
    await context.taskStore.appendAuditEvent(
      createAuditEvent({
        type: "tool.called",
        intent: tool.intent,
        messageId: correlationId,
        remotePeerId:
          typeof rawParams.targetOwnerId === "string" ? rawParams.targetOwnerId : "local",
        direction: tool.isMeshTool ? "outbound" : "local",
        verificationStatus: "verified",
        latencyMs: 0,
        outcome: "deny",
        summary: `tool call blocked: ${toolName}: ${firewall.reason}`,
        createdAt: new Date().toISOString(),
      }),
    );
    return {
      ok: false,
      error: firewall.reason,
      toolName,
      correlationId,
      latencyMs: Date.now() - startTime,
      approvalRequired: firewall.action === "approval_required" ? true : undefined,
    };
  }
  const params = firewall.params;

  // Audit the tool call
  await context.taskStore.appendAuditEvent(
    createAuditEvent({
      type: "tool.called",
      intent: tool.intent,
      messageId: correlationId,
      remotePeerId: params.targetOwnerId as string | undefined ?? "local",
      direction: tool.isMeshTool ? "outbound" : "local",
      verificationStatus: "verified",
      latencyMs: 0,
      outcome: "record",
      summary:
        firewall.rewrites.length > 0
          ? `tool call: ${toolName} (${firewall.rewrites.join("; ")})`
          : `tool call: ${toolName}`,
      createdAt: new Date().toISOString(),
    }),
  );

  try {
    if (tool.isMeshTool && tool.intent) {
      return await executeMeshTool(tool, params, context, correlationId, startTime);
    } else if (toolName === "vault.search") {
      return await executeVaultSearch(params, vaultSearchFn, correlationId, startTime);
    } else if (toolName === "mesh.market.search" || toolName === "mesh.market.shortlist") {
      if (!context.marketSearch) {
        return {
          ok: false,
          error: "marketSearch is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const query = typeof params.query === "string" ? params.query.trim() : "";
      if (toolName === "mesh.market.shortlist" && !query) {
        return {
          ok: false,
          error: "query is required",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const limitRaw = typeof params.limit === "number" ? params.limit : undefined;
      const searchLimit =
        toolName === "mesh.market.shortlist"
          ? Math.max(limitRaw ?? 8, 8)
          : limitRaw;
      try {
        const result = await context.marketSearch({
          query: query || undefined,
          limit: searchLimit,
        });
        const cards = Array.isArray(result.cards) ? result.cards : [];
        if (toolName === "mesh.market.search") {
          return {
            ok: true,
            result: { cards },
            toolName,
            correlationId,
            latencyMs: Date.now() - startTime,
          };
        }
        const { shortlistMarketCards } = await import("@envoymesh/api");
        const shortLimit = Math.max(1, Math.min(5, limitRaw ?? 3));
        const items = shortlistMarketCards(
          cards as Array<{
            updatedAt: string;
            title: string;
            price: { amount: string; currency: string };
          }>,
          shortLimit,
        );
        return {
          ok: true,
          result: { query, items },
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
    } else if (toolName === "mesh.library_list") {
      if (!context.listLibraryItems) {
        return {
          ok: false,
          error: "listLibraryItems is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const query = typeof params.query === "string" ? params.query : undefined;
      const items = await context.listLibraryItems(query);
      return {
        ok: true,
        result: { items },
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.library_read") {
      if (!context.readLibraryItemContent) {
        return {
          ok: false,
          error: "readLibraryItemContent is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      let relativePath = typeof params.relativePath === "string" ? params.relativePath.trim() : "";
      const documentId = typeof params.documentId === "string" ? params.documentId.trim() : "";
      if (!relativePath && documentId) {
        if (!context.listLibraryItems) {
          return {
            ok: false,
            error: "listLibraryItems is required to resolve documentId",
            toolName,
            correlationId,
            latencyMs: Date.now() - startTime,
          };
        }
        const items = (await context.listLibraryItems()) as Array<{
          documentId: string;
          relativePath: string;
        }>;
        const match = items.find((item) => item.documentId === documentId);
        if (!match) {
          return {
            ok: false,
            error: `Document not found: ${documentId}`,
            toolName,
            correlationId,
            latencyMs: Date.now() - startTime,
          };
        }
        relativePath = match.relativePath;
      }
      if (!relativePath) {
        return {
          ok: false,
          error: "relativePath or documentId is required",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      try {
        const maxBytes = typeof params.maxBytes === "number" ? params.maxBytes : undefined;
        const content = await context.readLibraryItemContent({ relativePath, maxBytes });
        return {
          ok: true,
          result: formatAgentFileReadResult({ source: "vault", relativePath, content }),
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
    } else if (toolName === "mesh.files_list_all") {
      const query = typeof params.query === "string" ? params.query : undefined;
      const vaultItems = context.listLibraryItems
        ? ((await context.listLibraryItems(query)) as LibraryItem[])
        : [];
      const workspaceItems = context.listOpenClawWorkspaceFiles
        ? ((await context.listOpenClawWorkspaceFiles(query)) as WorkspaceListItem[])
        : [];
      const result = buildAllLocalFilesList({ vaultItems, workspaceItems });
      return {
        ok: true,
        result,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.files_read") {
      const readResult = await executeUnifiedFileRead(params, context);
      return {
        ...readResult,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.library_discover") {
      if (!context.discoverPublishedLibrary) {
        return {
          ok: false,
          error: "discoverPublishedLibrary is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const peers = await context.discoverPublishedLibrary(params);
      return {
        ok: true,
        result: { peers },
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.library_publish") {
      if (!context.setLibraryItemPublished) {
        return {
          ok: false,
          error: "setLibraryItemPublished is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const documentId = params.documentId as string | undefined;
      if (!documentId?.trim()) {
        return {
          ok: false,
          error: "documentId is required",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const published = params.published !== false;
      await context.setLibraryItemPublished(documentId.trim(), published);
      return {
        ok: true,
        result: { documentId: documentId.trim(), published },
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.notes_create") {
      if (!context.createNote) {
        return {
          ok: false,
          error: "createNote is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const filename = typeof params.filename === "string" ? params.filename.trim() : "";
      const content = typeof params.content === "string" ? params.content : "";
      if (!filename || !content) {
        return {
          ok: false,
          error: "filename and content are required",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const sensitivity =
        params.sensitivity === "public" || params.sensitivity === "friends"
          ? params.sensitivity
          : "private";
      try {
        const note = await context.createNote({
          filename,
          content,
          subfolder: typeof params.subfolder === "string" ? params.subfolder : undefined,
          sensitivity,
        });
        const exports: Record<string, unknown> = {};
        if (params.exportToObsidian === true && context.exportNotesToLinkedObsidian) {
          exports.obsidian = await context.exportNotesToLinkedObsidian({
            relativePaths: [note.relativePath],
          });
        }
        if (params.exportToMcp === true && context.exportNotesToMcp) {
          exports.mcp = await context.exportNotesToMcp({
            relativePaths: [note.relativePath],
          });
        }
        return {
          ok: true,
          result: { ...note, sensitivity, exports },
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
    } else if (toolName === "mesh.notes_export_obsidian") {
      if (!context.exportNotesToLinkedObsidian) {
        return {
          ok: false,
          error: "exportNotesToLinkedObsidian is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const relativePaths = Array.isArray(params.relativePaths)
        ? params.relativePaths.filter((p): p is string => typeof p === "string" && p.trim().length > 0)
        : [];
      if (!relativePaths.length) {
        return {
          ok: false,
          error: "relativePaths is required",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const result = await context.exportNotesToLinkedObsidian({
        relativePaths,
        targetRootLabel:
          typeof params.targetRootLabel === "string" ? params.targetRootLabel : undefined,
        mode:
          params.mode === "mirror-source" || params.mode === "envoymesh-export"
            ? params.mode
            : undefined,
      });
      return {
        ok: result.ok,
        result,
        error: result.ok ? undefined : result.reason,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.notes_export_mcp") {
      if (!context.exportNotesToMcp) {
        return {
          ok: false,
          error: "exportNotesToMcp is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const relativePaths = Array.isArray(params.relativePaths)
        ? params.relativePaths.filter((p): p is string => typeof p === "string" && p.trim().length > 0)
        : [];
      if (!relativePaths.length) {
        return {
          ok: false,
          error: "relativePaths is required",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const result = await context.exportNotesToMcp({ relativePaths });
      return {
        ok: result.ok,
        result,
        error: result.ok ? undefined : result.reason,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.share_profile_gallery_photo") {
      if (!context.submitAgentShareProposal || !context.loadHumanProfile) {
        return {
          ok: false,
          error: "loadHumanProfile and submitAgentShareProposal must be configured",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const targetOwnerId = params.targetOwnerId as string | undefined;
      const photoId = params.photoId as string | undefined;
      const vaultRelativePath = params.vaultRelativePath as string | undefined;
      if (!targetOwnerId?.trim()) {
        return {
          ok: false,
          error: "targetOwnerId is required",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const hp = await context.loadHumanProfile();
      const gallery = hp?.galleryPhotos ?? [];
      const photo = gallery.find(
        (p) =>
          (photoId?.trim() && p.photoId === photoId.trim()) ||
          (vaultRelativePath?.trim() && p.vaultRelativePath === vaultRelativePath.trim()),
      );
      if (!photo) {
        return {
          ok: false,
          error: "gallery photo not found on profile",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const bondLevel =
        (await context.getBonds?.())?.find((b) => b.peerOwnerId === targetOwnerId.trim())?.level ?? "public";
      const sensitivity = galleryPhotoShareSensitivity(photo.visibility);
      if (
        context.profileMedia &&
        context.shareFile &&
        canAgentAutonomousShareGalleryPhoto({
          policy: context.profileMedia,
          photo,
          bondLevel,
        })
      ) {
        await context.shareFile({
          targetOwnerId: targetOwnerId.trim(),
          vaultRelativePath: photo.vaultRelativePath,
          sensitivity,
        });
        return {
          ok: true,
          result: {
            autoShared: true,
            targetOwnerId: targetOwnerId.trim(),
            photoId: photo.photoId,
            vaultRelativePath: photo.vaultRelativePath,
          },
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const proposal = await context.submitAgentShareProposal({
        targetOwnerId: targetOwnerId.trim(),
        vaultRelativePath: photo.vaultRelativePath,
        sensitivity,
        summary: params.summary as string | undefined,
      });
      return {
        ok: true,
        result: proposal,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.share_propose") {
      if (!context.submitAgentShareProposal) {
        return {
          ok: false,
          error: "submitAgentShareProposal is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const targetOwnerId = params.targetOwnerId as string | undefined;
      const vaultRelativePath = params.vaultRelativePath as string | undefined;
      if (!targetOwnerId?.trim() || !vaultRelativePath?.trim()) {
        return {
          ok: false,
          error: "targetOwnerId and vaultRelativePath are required",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const sensitivity = (params.sensitivity as "public" | "friends" | "private") ?? "friends";
      const bondLevel =
        (await context.getBonds?.())?.find((b) => b.peerOwnerId === targetOwnerId.trim())?.level ?? "public";
      if (
        context.documentAutonomy &&
        context.shareFile &&
        canAutonomousShareFile({
          policy: context.documentAutonomy,
          bondLevel,
          sensitivity,
        })
      ) {
        await context.shareFile({
          targetOwnerId: targetOwnerId.trim(),
          vaultRelativePath: vaultRelativePath.trim(),
          sensitivity,
        });
        return {
          ok: true,
          result: { autoShared: true, targetOwnerId: targetOwnerId.trim(), vaultRelativePath: vaultRelativePath.trim() },
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const proposal = await context.submitAgentShareProposal({
        targetOwnerId: targetOwnerId.trim(),
        vaultRelativePath: vaultRelativePath.trim(),
        sensitivity,
        summary: params.summary as string | undefined,
      });
      return {
        ok: true,
        result: proposal,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.library_request_share") {
      if (!context.discoverPublishedLibrary || !context.sendChat || !context.getBonds) {
        return {
          ok: false,
          error: "discoverPublishedLibrary, sendChat, and getBonds must be configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const targetOwnerHint = params.targetOwnerHint as string | undefined;
      if (!targetOwnerHint?.trim()) {
        return {
          ok: false,
          error: "targetOwnerHint is required",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const outcome = await runLibraryRequestShare(
        {
          getBonds: context.getBonds,
          discoverPublishedLibrary: async (p): Promise<DiscoverPublishedLibraryPeerResult[]> =>
            (await context.discoverPublishedLibrary!(p as Record<string, unknown> | undefined)) as DiscoverPublishedLibraryPeerResult[],
          sendChat: context.sendChat,
        },
        {
          targetOwnerHint: targetOwnerHint.trim(),
          fileTitleQuery: params.fileTitleQuery as string | undefined,
          relativePath: params.relativePath as string | undefined,
          contentHashPrefix: params.contentHashPrefix as string | undefined,
        },
      );
      if (!outcome.ok) {
        return {
          ok: false,
          error: outcome.error,
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      return {
        ok: true,
        result: outcome.result,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.transfer_status") {
      const correlationId = params.correlationId as string | undefined;
      if (correlationId?.trim()) {
        if (!context.getTransferStatus) {
          return {
            ok: false,
            error: "getTransferStatus is not configured on this tool context",
            toolName,
            correlationId: randomUUID(),
            latencyMs: Date.now() - startTime,
          };
        }
        const status = await context.getTransferStatus(correlationId.trim());
        return {
          ok: true,
          result: { status },
          toolName,
          correlationId: randomUUID(),
          latencyMs: Date.now() - startTime,
        };
      }
      if (!context.listActiveTransfers) {
        return {
          ok: false,
          error: "listActiveTransfers is not configured on this tool context",
          toolName,
          correlationId: randomUUID(),
          latencyMs: Date.now() - startTime,
        };
      }
      const transfers = await context.listActiveTransfers();
      return {
        ok: true,
        result: { transfers },
        toolName,
        correlationId: randomUUID(),
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.share_list_pending") {
      if (!context.listPendingShareOffers) {
        return {
          ok: false,
          error: "listPendingShareOffers is not configured on this tool context",
          toolName,
          correlationId: randomUUID(),
          latencyMs: Date.now() - startTime,
        };
      }
      const offers = await context.listPendingShareOffers();
      return {
        ok: true,
        result: { offers },
        toolName,
        correlationId: randomUUID(),
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.share_list_proposals") {
      if (!context.listAgentShareProposals) {
        return {
          ok: false,
          error: "listAgentShareProposals is not configured on this tool context",
          toolName,
          correlationId: randomUUID(),
          latencyMs: Date.now() - startTime,
        };
      }
      const proposals = await context.listAgentShareProposals();
      return {
        ok: true,
        result: { proposals },
        toolName,
        correlationId: randomUUID(),
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.library_export_ipfs") {
      if (!context.exportLibraryItemToIpfs) {
        return {
          ok: false,
          error: "exportLibraryItemToIpfs is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const documentId = params.documentId as string | undefined;
      if (!documentId?.trim()) {
        return {
          ok: false,
          error: "documentId is required",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const exportResult = await context.exportLibraryItemToIpfs(documentId.trim());
      return {
        ok: true,
        result: exportResult,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.library_verify_ipfs_gateway") {
      if (!context.verifyLibraryItemIpfsGateway) {
        return {
          ok: false,
          error: "verifyLibraryItemIpfsGateway is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const documentId = params.documentId as string | undefined;
      if (!documentId?.trim()) {
        return {
          ok: false,
          error: "documentId is required",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const verifyResult = await context.verifyLibraryItemIpfsGateway({
        documentId: documentId.trim(),
        gatewayUrl: params.gatewayUrl as string | undefined,
      });
      return {
        ok: true,
        result: verifyResult,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.list-pending") {
      if (!context.listPendingApprovals) {
        return {
          ok: false,
          error: "listPendingApprovals is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const items = await context.listPendingApprovals();
      return {
        ok: true,
        result: { items, count: items.length },
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.approve") {
      if (!context.approvePendingApproval) {
        return {
          ok: false,
          error: "approvePendingApproval is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const itemId = params.itemId as string | undefined;
      if (!itemId?.trim()) {
        return { ok: false, error: "itemId is required", toolName, correlationId, latencyMs: Date.now() - startTime };
      }
      const result = await context.approvePendingApproval(itemId.trim(), params.notes as string | undefined);
      return {
        ok: result.ok,
        result,
        error: result.ok ? undefined : result.error,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.reject") {
      if (!context.rejectPendingApproval) {
        return {
          ok: false,
          error: "rejectPendingApproval is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const itemId = params.itemId as string | undefined;
      if (!itemId?.trim()) {
        return { ok: false, error: "itemId is required", toolName, correlationId, latencyMs: Date.now() - startTime };
      }
      const result = await context.rejectPendingApproval(itemId.trim(), params.notes as string | undefined);
      return {
        ok: result.ok,
        result,
        error: result.ok ? undefined : result.error,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.agent_card.request") {
      if (!context.requestAgentCard) {
        return {
          ok: false,
          error: "requestAgentCard is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const targetOwnerId = params.targetOwnerId as string | undefined;
      if (!targetOwnerId?.trim()) {
        return { ok: false, error: "targetOwnerId is required", toolName, correlationId, latencyMs: Date.now() - startTime };
      }
      const result = await context.requestAgentCard(targetOwnerId.trim());
      return {
        ok: result.ok,
        result,
        error: result.ok ? undefined : result.error,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.get_agent_card") {
      if (!context.getAgentCard) {
        return {
          ok: false,
          error: "getAgentCard is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const ownerId = params.ownerId as string | undefined;
      if (!ownerId?.trim()) {
        return { ok: false, error: "ownerId is required", toolName, correlationId, latencyMs: Date.now() - startTime };
      }
      const card = await context.getAgentCard(ownerId.trim());
      return {
        ok: true,
        result: card ?? null,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.list_agent_network_workers") {
      if (!context.listAgentNetworkWorkers) {
        return {
          ok: false,
          error: "listAgentNetworkWorkers is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const requiredSkill =
        typeof params.requiredSkill === "string" && params.requiredSkill.trim()
          ? params.requiredSkill.trim()
          : undefined;
      const limit = typeof params.limit === "number" ? params.limit : undefined;
      const workers = await context.listAgentNetworkWorkers({ requiredSkill, limit });
      return {
        ok: true,
        result: { workers, count: workers.length },
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.probe_peer") {
      if (!context.probeAgentNetworkPeer) {
        return {
          ok: false,
          error: "probeAgentNetworkPeer is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const ownerId =
        typeof params.ownerId === "string" && params.ownerId.trim() ? params.ownerId.trim() : undefined;
      const peerId =
        typeof params.peerId === "string" && params.peerId.trim() ? params.peerId.trim() : undefined;
      if (!ownerId && !peerId) {
        return {
          ok: false,
          error: "ownerId or peerId is required",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const refresh = params.refresh === undefined ? true : Boolean(params.refresh);
      const probed = await context.probeAgentNetworkPeer({ ownerId, peerId, refresh });
      return {
        ok: probed.ok,
        result: probed,
        error: probed.ok ? undefined : probed.error,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.match_capability_route") {
      const routeId = typeof params.routeId === "string" ? params.routeId.trim() : "";
      let localManifestCapabilities: string[] | undefined;
      if (context.getLocalCapabilityManifest) {
        const manifest = await context.getLocalCapabilityManifest();
        localManifestCapabilities = manifest?.capabilities;
      }
      if (routeId) {
        const route = resolveAgentCapabilityRouteById(routeId, { localManifestCapabilities });
        if (!route) {
          return {
            ok: false,
            error: `Unknown routeId: ${routeId}`,
            toolName,
            correlationId,
            latencyMs: Date.now() - startTime,
          };
        }
        return {
          ok: true,
          result: { route, audience: "agent" },
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const goal = typeof params.goal === "string" ? params.goal.trim() : undefined;
      const capabilityIds = Array.isArray(params.capabilityIds)
        ? params.capabilityIds.map((id) => String(id))
        : undefined;
      const maxResults =
        typeof params.maxResults === "number" && params.maxResults > 0
          ? Math.min(params.maxResults, 10)
          : undefined;
      if (!goal && (!capabilityIds || capabilityIds.length === 0)) {
        return {
          ok: false,
          error: "Provide goal and/or capabilityIds, or routeId for a single plan",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const routes = matchAgentCapabilityRoutes({
        goal,
        capabilityIds,
        localManifestCapabilities,
        maxResults,
      });
      return {
        ok: true,
        result: { routes, audience: "agent" },
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.capability_provider.start") {
      if (!context.startCapabilityProviderJob) {
        return {
          ok: false,
          error: "startCapabilityProviderJob is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const goal = typeof params.goal === "string" ? params.goal.trim() : "";
      if (!goal) {
        return {
          ok: false,
          error: "goal is required",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const capabilityIds = Array.isArray(params.capabilityIds)
        ? params.capabilityIds.map((id) => String(id))
        : undefined;
      const targetOwnerId =
        typeof params.targetOwnerId === "string" ? params.targetOwnerId.trim() : undefined;
      try {
        const started = await context.startCapabilityProviderJob({
          goal,
          capabilityIds,
          targetOwnerId: targetOwnerId || undefined,
        });
        return {
          ok: true,
          result: started,
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : String(error),
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
    } else if (toolName === "mesh.task.propose") {
      if (!context.sendTaskPropose) {
        return {
          ok: false,
          error: "sendTaskPropose is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const targetOwnerId = typeof params.targetOwnerId === "string" ? params.targetOwnerId.trim() : "";
      const objective = typeof params.objective === "string" ? params.objective.trim() : "";
      if (!targetOwnerId || !objective) {
        return {
          ok: false,
          error: "targetOwnerId and objective are required",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const result = await context.sendTaskPropose({
        targetOwnerId,
        objective,
        correlationId: typeof params.correlationId === "string" ? params.correlationId : correlationId,
      });
      return {
        ok: result.ok,
        result: result.result,
        error: result.error,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.task.cancel") {
      if (!context.sendTaskCancel) {
        return {
          ok: false,
          error: "sendTaskCancel is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const targetOwnerId = typeof params.targetOwnerId === "string" ? params.targetOwnerId.trim() : "";
      const taskId = typeof params.taskId === "string" ? params.taskId.trim() : "";
      if (!targetOwnerId || !taskId) {
        return {
          ok: false,
          error: "targetOwnerId and taskId are required",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const reason = typeof params.reason === "string" ? params.reason.trim() : undefined;
      const result = await context.sendTaskCancel({
        targetOwnerId,
        taskId,
        reason,
        correlationId: typeof params.correlationId === "string" ? params.correlationId : correlationId,
      });
      return {
        ok: result.ok,
        error: result.error,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.task.await_result") {
      if (!context.awaitTaskResult) {
        return {
          ok: false,
          error: "awaitTaskResult is not configured on this tool context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const taskId = typeof params.taskId === "string" ? params.taskId.trim() : "";
      if (!taskId) {
        return {
          ok: false,
          error: "taskId is required",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const timeoutMs =
        typeof params.timeoutMs === "number" && params.timeoutMs > 0 ? params.timeoutMs : 30_000;
      const pollIntervalMs =
        typeof params.pollIntervalMs === "number" && params.pollIntervalMs > 0
          ? params.pollIntervalMs
          : 1_000;
      const result = await context.awaitTaskResult({ taskId, timeoutMs, pollIntervalMs });
      return {
        ok: result.ok,
        result: result.result,
        error: result.reason,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.intro.run_autopilot") {
      if (!context.trustIntro?.trustModeEnabled) {
        return {
          ok: false,
          error: "Trust mode disabled — mesh.intro.* tools are unavailable",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      if (!context.trustIntro.friendAutopilotEnabled) {
        return {
          ok: false,
          error: "Friend autopilot disabled — enable in Settings → Trust mode",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const geoTagHashes = friendMatchingGeoTagHashes({
        matchingLocation: context.trustIntro.friendMatchingPreferencesSigned?.matchingLocation,
        matchingLocationScope: context.trustIntro.friendMatchingPreferencesSigned?.matchingLocationScope,
        humanProfile: context.trustIntro.humanProfileLocation,
      });
      const geoSearchTopics = friendMatchingGeoSearchTopics({
        matchingLocation: context.trustIntro.friendMatchingPreferencesSigned?.matchingLocation,
        matchingLocationScope: context.trustIntro.friendMatchingPreferencesSigned?.matchingLocationScope,
        humanProfile: context.trustIntro.humanProfileLocation,
      });
      const matching = {
        friendMatchingPreferencesText: context.trustIntro.friendMatchingPreferencesText ?? "",
        humanProfileSummary: context.trustIntro.humanProfileSummary ?? {},
        geoSearchTopics,
        geoTagHashes,
      };
      const maxResponses =
        typeof params.maxResponses === "number" && params.maxResponses > 0
          ? Math.min(params.maxResponses, 25)
          : 10;
      const broadcast = await executeTool(
        "mesh.intro.broadcast_search",
        {
          requestedTagHashes: geoTagHashes,
          requestedSensitivity: "public",
          maxResponses,
          ttl: 1,
        },
        { ...context, approvalGranted: true },
        vaultSearchFn,
      );
      if (context.recordFriendAutopilotPass) {
        await context.recordFriendAutopilotPass({
          ok: broadcast.ok,
          error: broadcast.ok ? undefined : broadcast.error,
          trigger: "manual",
          correlationId,
        });
      }
      return {
        ok: broadcast.ok,
        result: { matching, broadcast: broadcast.result ?? null },
        error: broadcast.ok ? undefined : broadcast.error,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.intro.matching_context") {
      if (!context.trustIntro?.trustModeEnabled) {
        return {
          ok: false,
          error: "Trust mode disabled — mesh.intro.* tools are unavailable",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const geoTagHashes = friendMatchingGeoTagHashes({
        matchingLocation: context.trustIntro.friendMatchingPreferencesSigned?.matchingLocation,
        matchingLocationScope: context.trustIntro.friendMatchingPreferencesSigned?.matchingLocationScope,
        humanProfile: context.trustIntro.humanProfileLocation,
      });
      const geoSearchTopics = friendMatchingGeoSearchTopics({
        matchingLocation: context.trustIntro.friendMatchingPreferencesSigned?.matchingLocation,
        matchingLocationScope: context.trustIntro.friendMatchingPreferencesSigned?.matchingLocationScope,
        humanProfile: context.trustIntro.humanProfileLocation,
      });
      return {
        ok: true,
        result: {
          friendMatchingPreferencesText: context.trustIntro.friendMatchingPreferencesText ?? "",
          humanProfileSummary: context.trustIntro.humanProfileSummary ?? {},
          geoSearchTopics,
          geoTagHashes,
        },
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.mcp.list_tools") {
      // Phase 48A — MCP Tool Consumer: list tools from configured servers.
      const serverName = typeof params.serverName === "string" ? params.serverName : undefined;
      const mgr = context.mcpConsumerManager;
      if (!mgr) {
        return {
          ok: false,
          error: "No MCP consumers configured. Add 'mcpConsumers' to node-config.json.",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const result = await mgr.listMcpTools(serverName);
      return {
        ok: result.ok,
        result: result.ok ? { tools: result.tools } : undefined,
        error: result.error,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.mcp.call_tool") {
      // Phase 48A — MCP Tool Consumer: call a tool on a configured server.
      const serverName = typeof params.serverName === "string" ? params.serverName : "";
      const mcpToolName = typeof params.toolName === "string" ? params.toolName : "";
      const mcpArgs = (params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments))
        ? params.arguments as Record<string, unknown>
        : {};
      if (!serverName || !mcpToolName) {
        return {
          ok: false,
          error: "Missing required params: serverName and toolName",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const mgr = context.mcpConsumerManager;
      if (!mgr) {
        return {
          ok: false,
          error: "No MCP consumers configured. Add 'mcpConsumers' to node-config.json.",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const result = await mgr.callMcpTool(serverName, mcpToolName, mcpArgs);
      return {
        ok: result.ok,
        result: result.ok ? { content: result.content, structuredContent: result.structuredContent } : undefined,
        error: result.error,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.intelligence_report") {
      if (!context.generateIntelligenceReport) {
        return {
          ok: false,
          error: "mesh.intelligence_report is not wired in this context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const report = await context.generateIntelligenceReport();
      return {
        ok: true,
        result: { report },
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.get-digest") {
      if (!context.getDigest) {
        return {
          ok: false,
          error: "mesh.get-digest is not wired in this context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const period =
        params.period === "weekly" || params.period === "daily" ? params.period : "daily";
      const digestResult = await context.getDigest({ period });
      return {
        ok: digestResult.ok,
        result: digestResult.ok
          ? {
              period: digestResult.period,
              summaryText: digestResult.summaryText,
              headlines: digestResult.headlines,
              digest: digestResult.digest,
            }
          : undefined,
        error: digestResult.error,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.get-digest-config") {
      if (!context.getDigestConfig) {
        return {
          ok: false,
          error: "mesh.get-digest-config is not wired in this context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const cfg = await context.getDigestConfig();
      return {
        ok: cfg.ok,
        result: { config: cfg.config, nextScheduledAt: cfg.nextScheduledAt },
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.browser" || toolName === "mesh.print") {
      const executed = await executeMeshOasisTool(toolName, params);
      return {
        ok: executed.ok,
        result: executed.result,
        error: executed.error,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else if (toolName === "mesh.discover_cluster") {
      if (!context.discoverAndCluster) {
        return {
          ok: false,
          error: "mesh.discover_cluster is not wired in this context",
          toolName,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const seedTopics = Array.isArray(params.seedTopics)
        ? params.seedTopics.filter((t): t is string => typeof t === "string")
        : undefined;
      const seedCapabilities = Array.isArray(params.seedCapabilities)
        ? params.seedCapabilities.filter((t): t is string => typeof t === "string")
        : undefined;
      const summary = await context.discoverAndCluster({ seedTopics, seedCapabilities });
      return {
        ok: true,
        result: { summary },
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    } else {
      return {
        ok: false,
        error: `Tool ${toolName} is not executable directly`,
        toolName,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return {
      ok: false,
      error: errorMessage,
      toolName,
      correlationId,
      latencyMs: Date.now() - startTime,
    };
  }
}

/**
 * Execute a mesh-based tool (sends intent over the network).
 */
async function executeMeshTool(
  tool: ToolDefinition,
  params: ToolParams,
  context: MeshToolContext,
  correlationId: string,
  startTime: number,
): Promise<ToolResult> {
  if (!context.mesh) {
    return {
      ok: false,
      error: "Mesh not available",
      toolName: tool.name,
      correlationId,
      latencyMs: Date.now() - startTime,
    };
  }

  const targetOwnerId = params.targetOwnerId as string | undefined;
  if (tool.intent !== "broadcast.request" && !targetOwnerId) {
    return {
      ok: false,
      error: `Missing required parameter: targetOwnerId`,
      toolName: tool.name,
      correlationId,
      latencyMs: Date.now() - startTime,
    };
  }

  // Policy check: can we send to this target?
  if (targetOwnerId) {
    const bond = await context.trustStore.getTrustRecord(targetOwnerId);
    const bondLevel = bond?.level ?? "public";

    const decision = evaluatePolicy({
      peerId: targetOwnerId,
      bondLevel,
      intent: tool.intent!,
      requestedSensitivity: params.requestedSensitivity as Sensitivity ?? "public",
    });

    if (decision.action === "deny") {
      return {
        ok: false,
        error: `Policy denied: ${decision.reason}`,
        toolName: tool.name,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    }
  }

  // Look up target peer ID
  let targetPeerId: string | undefined;
  if (targetOwnerId) {
    const peerRecords = await context.peerDirectoryStore.listPeerRecords();
    const targetPeer = peerRecords.find((p) => p.ownerId === targetOwnerId);
    targetPeerId = targetPeer?.peerId;
  }

  // Build the envelope based on intent
  const senderPeerId = context.agentIdentity.agentPeerId;

  switch (tool.intent) {
    case "chat.message": {
      if (!targetPeerId) {
        return {
          ok: false,
          error: `Contact not found: ${targetOwnerId}`,
          toolName: tool.name,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }

      const envelope = signUnsignedEnvelope(
        createUnsignedEnvelope({
          senderPeerId,
          senderPublicKey: context.agentIdentity.publicKeyPem,
          senderRole: "agent",
          recipientPeerId: targetPeerId,
          recipientRole: "human",
          intent: "chat.message",
          payload: createChatMessagePayload({
            senderOwnerId: context.ownerIdentity.ownerId,
            text: params.text as string,
          }),
          agentCredential: context.agentCredential,
        }),
        context.agentIdentity.privateKeyPem,
      );

      await sendEnvelopeWithRetry({
        mesh: context.mesh,
        transportPeerId: targetPeerId,
        envelope,
        dialHints: [`/p2p/${targetPeerId}`],
      });
      return {
        ok: true,
        result: { sent: true, messageId: envelope.messageId },
        toolName: tool.name,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    }

    case "knowledge.query": {
      if (!targetPeerId) {
        return {
          ok: false,
          error: `Contact not found: ${targetOwnerId}`,
          toolName: tool.name,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }

      const envelope = signUnsignedEnvelope(
        createUnsignedEnvelope({
          senderPeerId,
          senderPublicKey: context.agentIdentity.publicKeyPem,
          senderRole: "agent",
          recipientPeerId: targetPeerId,
          recipientRole: "human",
          intent: "knowledge.query",
          correlationId,
          payload: createKnowledgeQueryPayload({
            query: params.query as string,
            requestedSensitivity: (params.requestedSensitivity as Sensitivity) ?? "public",
          }),
          agentCredential: context.agentCredential,
        }),
        context.agentIdentity.privateKeyPem,
      );

      // Send and wait for response
      const response = await sendExpectReplyWithRetry({
        mesh: context.mesh,
        transportPeerId: targetPeerId,
        envelope,
        dialHints: [`/p2p/${targetPeerId}`],
        timeoutMs: 30000,
      });
      return {
        ok: true,
        result: response,
        toolName: tool.name,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    }

    case "discovery.request": {
      if (!targetOwnerId) {
        return {
          ok: false,
          error: "targetOwnerId is required for discovery.search",
          toolName: tool.name,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const peerRecordsForDisc = await context.peerDirectoryStore.listPeerRecords();
      const targetPeerDisc = peerRecordsForDisc.find((p) => p.ownerId === targetOwnerId);
      const transportPeerId = targetPeerDisc?.peerId;
      if (!transportPeerId) {
        return {
          ok: false,
          error: `Contact not found: ${targetOwnerId}`,
          toolName: tool.name,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const recipientEnvelopePeerId = targetPeerDisc?.devicePublicKeyPem
        ? derivePeerId(targetPeerDisc.devicePublicKeyPem)
        : targetOwnerId.startsWith("envoy_")
          ? targetOwnerId
          : transportPeerId;
      const tagHashes = (params.requestedTagHashes as string[] | undefined) ?? [];
      let caps = (params.requestedCapabilities as string[] | undefined) ?? [];
      const fileTitleQuery = params.fileTitleQuery as string | undefined;
      const hashPrefixes = params.requestedContentHashPrefixes as string[] | undefined;
      if (
        tagHashes.length === 0 &&
        caps.length === 0 &&
        !fileTitleQuery?.trim() &&
        (!hashPrefixes || hashPrefixes.length === 0)
      ) {
        caps = [...caps, PUBLISHED_LIB_CAPABILITY];
      }
      const envelope = signUnsignedEnvelope(
        createUnsignedEnvelope({
          senderPeerId,
          senderPublicKey: context.agentIdentity.publicKeyPem,
          senderRole: "agent",
          recipientPeerId: recipientEnvelopePeerId,
          recipientRole: "human",
          intent: "discovery.request",
          correlationId,
          payload: createDiscoveryRequestPayload({
            requesterOwnerId: context.ownerIdentity.ownerId,
            requestedTagHashes: tagHashes,
            requestedCapabilities: caps,
            maxResults: (params.maxResults as number | undefined) ?? 5,
            requestedSensitivity:
              (params.requestedSensitivity as "public" | "friends" | "private" | undefined) ?? "public",
            fileTitleQuery,
            requestedContentHashPrefixes: hashPrefixes,
          }),
          agentCredential: context.agentCredential,
        }),
        context.agentIdentity.privateKeyPem,
      );

      const reply = await sendExpectReplyWithRetry({
        mesh: context.mesh,
        transportPeerId,
        envelope,
        dialHints: [`/p2p/${transportPeerId}`],
        timeoutMs: (params.timeoutMs as number | undefined) ?? 25_000,
      });
      const result =
        reply.intent === "discovery.response"
          ? parseDiscoveryResponsePayload(reply.payload)
          : { unexpectedIntent: reply.intent, envelope: reply };
      return {
        ok: true,
        result,
        toolName: tool.name,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    }

    case "share.request": {
      if (!targetPeerId) {
        return {
          ok: false,
          error: `Contact not found: ${targetOwnerId}`,
          toolName: tool.name,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }

      const envelope = signUnsignedEnvelope(
        createUnsignedEnvelope({
          senderPeerId,
          senderPublicKey: context.agentIdentity.publicKeyPem,
          senderRole: "agent",
          recipientPeerId: targetPeerId,
          recipientRole: "human",
          intent: "share.request",
          payload: createShareRequestPayload({
            requestType: "file",
            relativePath: params.path as string,
            requestedSensitivity: (params.sensitivity as "public" | "friends" | "private") ?? "friends",
            fileOrigin: "sender",
          }),
          agentCredential: context.agentCredential,
        }),
        context.agentIdentity.privateKeyPem,
      );

      await sendEnvelopeWithRetry({
        mesh: context.mesh,
        transportPeerId: targetPeerId,
        envelope,
        dialHints: [`/p2p/${targetPeerId}`],
      });
      return {
        ok: true,
        result: { sent: true, messageId: envelope.messageId },
        toolName: tool.name,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    }

    case "bond.request": {
      const envelope = signUnsignedEnvelope(
        createUnsignedEnvelope({
          senderPeerId,
          senderPublicKey: context.agentIdentity.publicKeyPem,
          senderRole: "agent",
          recipientPeerId: targetPeerId,
          recipientRole: "human",
          intent: "bond.request",
          payload: {
            version: "0.1" as const,
            senderOwnerId: context.ownerIdentity.ownerId,
            displayName: params.displayName as string ?? "AI Agent",
            message: params.message as string | undefined,
            interests: (params.interests as string[]) ?? [],
            whatShares: [],
            requestedBondLevel: "direct" as const,
          },
          agentCredential: context.agentCredential,
        }),
        context.agentIdentity.privateKeyPem,
      );

      await sendEnvelopeWithRetry({
        mesh: context.mesh,
        transportPeerId: targetPeerId!,
        envelope,
        dialHints: [`/p2p/${targetPeerId}`],
      });
      return {
        ok: true,
        result: { sent: true, messageId: envelope.messageId },
        toolName: tool.name,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    }

    case "social.intro.sync": {
      const recipientAgentPeerId = params.recipientAgentPeerId as string;
      const counterpartyOwnerId = params.counterpartyOwnerId as string;
      const bond = await context.trustStore.getTrustRecord(counterpartyOwnerId);
      const bondLevel = bond?.level ?? "public";
      const decision = evaluatePolicy({
        peerId: counterpartyOwnerId,
        bondLevel,
        intent: "social.intro.sync",
      });
      if (decision.action === "deny") {
        return {
          ok: false,
          error: `Policy denied: ${decision.reason}`,
          toolName: tool.name,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }

      const envelope = signUnsignedEnvelope(
        createUnsignedEnvelope({
          senderPeerId,
          senderPublicKey: context.agentIdentity.publicKeyPem,
          senderRole: "agent",
          recipientPeerId: recipientAgentPeerId,
          recipientRole: "agent",
          intent: "social.intro.sync",
          payload: createSocialIntroSyncPayload({
            introCorrelationId: params.introCorrelationId as string,
            ownerId: context.ownerIdentity.ownerId,
            counterpartyOwnerIdHint: params.counterpartyOwnerIdHint as string | undefined,
            profileFragmentRefs: (params.profileFragmentRefs as string[]) ?? [],
            interest: params.interest as SocialIntroSyncPayload["interest"],
            noteToCounterpartyAgent: params.noteToCounterpartyAgent as string | undefined,
          }),
          agentCredential: context.agentCredential,
        }),
        context.agentIdentity.privateKeyPem,
      );

      await sendEnvelopeWithRetry({
        mesh: context.mesh,
        transportPeerId: recipientAgentPeerId,
        envelope,
        dialHints: [`/p2p/${recipientAgentPeerId}`],
      });
      return {
        ok: true,
        result: { sent: true, messageId: envelope.messageId },
        toolName: tool.name,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    }

    case "broadcast.request": {
      const relayPeerId = (params.relayPeerId as string | undefined)?.trim();
      if (!relayPeerId) {
        return {
          ok: false,
          error: "broadcast.request requires params.relayPeerId (libp2p relay peer id)",
          toolName: tool.name,
          correlationId,
          latencyMs: Date.now() - startTime,
        };
      }
      const envelope = signUnsignedEnvelope(
        createUnsignedEnvelope({
          senderPeerId,
          senderPublicKey: context.agentIdentity.publicKeyPem,
          senderRole: "agent",
          intent: "broadcast.request",
          payload: createBroadcastRequestPayload({
            queryId: (params.queryId as string) ?? randomUUID(),
            ttl: params.ttl as number | undefined,
            maxResponses: params.maxResponses as number | undefined,
            requestedTagHashes: (params.requestedTagHashes as string[]) ?? [],
            requestedCapabilities: (params.requestedCapabilities as string[]) ?? [],
            requestedSensitivity:
              (params.requestedSensitivity as "public" | "friends" | "private") ?? "public",
            senderOwnerId: context.ownerIdentity.ownerId,
            timeoutMs: params.timeoutMs as number | undefined,
          }),
          agentCredential: context.agentCredential,
        }),
        context.agentIdentity.privateKeyPem,
      );

      await sendEnvelopeWithRetry({
        mesh: context.mesh,
        transportPeerId: relayPeerId,
        envelope,
        dialHints: [`/p2p/${relayPeerId}`],
      });
      return {
        ok: true,
        result: { broadcastSent: true, messageId: envelope.messageId },
        toolName: tool.name,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
    }

    default:
      return {
        ok: false,
        error: `Unhandled mesh intent: ${tool.intent}`,
        toolName: tool.name,
        correlationId,
        latencyMs: Date.now() - startTime,
      };
  }
}

/**
 * Execute a local vault search.
 */
type VaultListItem = {
  documentId: string;
  relativePath: string;
  title: string;
  extension: string;
  byteLength: number;
  updatedAt: string;
  published: boolean;
};

type WorkspaceListItem = {
  relativePath: string;
  title: string;
  extension: string;
  byteLength: number;
  updatedAt: string;
};

type FileContentResult = {
  contentBase64: string;
  mimeType: string;
  sizeBytes: number;
  truncated: boolean;
};

function formatAgentFileReadResult(params: {
  source: "vault" | "workspace";
  relativePath: string;
  content: FileContentResult;
}): Record<string, unknown> {
  const result: Record<string, unknown> = {
    source: params.source,
    relativePath: params.relativePath,
    mimeType: params.content.mimeType,
    sizeBytes: params.content.sizeBytes,
    truncated: params.content.truncated,
    contentBase64: params.content.contentBase64,
  };
  if (isAgentReadableTextMime(params.content.mimeType)) {
    result.textContent = Buffer.from(params.content.contentBase64, "base64").toString("utf-8");
  }
  return result;
}

async function executeUnifiedFileRead(
  params: ToolParams,
  context: MeshToolContext,
): Promise<Omit<ToolResult, "toolName" | "correlationId" | "latencyMs">> {
  let relativePath = typeof params.relativePath === "string" ? params.relativePath.trim() : "";
  const documentId = typeof params.documentId === "string" ? params.documentId.trim() : "";
  const maxBytes = typeof params.maxBytes === "number" ? params.maxBytes : undefined;
  const requestedSource =
    params.source === "vault" || params.source === "workspace" ? params.source : undefined;

  if (!relativePath && documentId) {
    if (!context.listLibraryItems) {
      return { ok: false, error: "listLibraryItems is required to resolve documentId" };
    }
    const items = (await context.listLibraryItems()) as VaultListItem[];
    const match = items.find((item) => item.documentId === documentId);
    if (!match) {
      return { ok: false, error: `Document not found: ${documentId}` };
    }
    relativePath = match.relativePath;
  }

  if (!relativePath) {
    return { ok: false, error: "relativePath or documentId is required" };
  }

  let source = requestedSource;
  if (!source) {
    const listed = await resolveUnifiedFileSourceFromLists(context, relativePath);
    if (listed === "ambiguous") {
      return {
        ok: false,
        error: 'Path exists in both vault and workspace — pass source: "vault" or "workspace"',
      };
    }
    source = listed;
  }

  if (!source && context.readLibraryItemContent) {
    try {
      const content = await context.readLibraryItemContent({ relativePath, maxBytes });
      return {
        ok: true,
        result: formatAgentFileReadResult({ source: "vault", relativePath, content }),
      };
    } catch {
      /* try workspace next */
    }
  }

  if (!source && context.readOpenClawWorkspaceFile) {
    try {
      const content = await context.readOpenClawWorkspaceFile({ relativePath, maxBytes });
      return {
        ok: true,
        result: formatAgentFileReadResult({ source: "workspace", relativePath, content }),
      };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  }

  if (!source) {
    return {
      ok: false,
      error: "Could not determine file source — pass source from mesh.files_list_all",
    };
  }

  try {
    if (source === "workspace") {
      if (!context.readOpenClawWorkspaceFile) {
        return { ok: false, error: "readOpenClawWorkspaceFile is not configured on this tool context" };
      }
      const content = await context.readOpenClawWorkspaceFile({ relativePath, maxBytes });
      return {
        ok: true,
        result: formatAgentFileReadResult({ source, relativePath, content }),
      };
    }
    if (!context.readLibraryItemContent) {
      return { ok: false, error: "readLibraryItemContent is not configured on this tool context" };
    }
    const content = await context.readLibraryItemContent({ relativePath, maxBytes });
    return {
      ok: true,
      result: formatAgentFileReadResult({ source: "vault", relativePath, content }),
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

async function resolveUnifiedFileSourceFromLists(
  context: MeshToolContext,
  relativePath: string,
): Promise<"vault" | "workspace" | "ambiguous" | undefined> {
  let inVault = false;
  let inWorkspace = false;
  if (context.listLibraryItems) {
    const items = (await context.listLibraryItems()) as VaultListItem[];
    inVault = items.some((item) => item.relativePath === relativePath);
  }
  if (context.listOpenClawWorkspaceFiles) {
    const items = (await context.listOpenClawWorkspaceFiles()) as WorkspaceListItem[];
    inWorkspace = items.some((item) => item.relativePath === relativePath);
  }
  if (inVault && inWorkspace) {
    return "ambiguous";
  }
  if (inVault) {
    return "vault";
  }
  if (inWorkspace) {
    return "workspace";
  }
  return undefined;
}

function isAgentReadableTextMime(mimeType: string): boolean {
  const normalized = mimeType.trim().toLowerCase();
  return (
    normalized.startsWith("text/") ||
    normalized === "application/json" ||
    normalized === "application/xml" ||
    normalized === "application/javascript" ||
    normalized.endsWith("+json") ||
    normalized.endsWith("+xml")
  );
}

async function executeVaultSearch(
  params: ToolParams,
  vaultSearchFn: ((query: string, limit?: number) => Promise<unknown>) | undefined,
  correlationId: string,
  startTime: number,
): Promise<ToolResult> {
  if (!vaultSearchFn) {
    return {
      ok: false,
      error: "Vault search not available",
      toolName: "vault.search",
      correlationId,
      latencyMs: Date.now() - startTime,
    };
  }

  const query = params.query as string;
  const limit = params.limit as number | undefined;
  const results = await vaultSearchFn(query, limit);

  return {
    ok: true,
    result: results,
    toolName: "vault.search",
    correlationId,
    latencyMs: Date.now() - startTime,
  };
}

/**
 * Get a list of all available tools (for mesh.list-tools).
 */
export function listAgentTools(opts?: { trustModeEnabled?: boolean }): ToolDefinition[] {
  const registry = new ToolRegistry(opts?.trustModeEnabled ?? false);
  return registry.listTools();
}

/** MCP tools/list-shaped descriptor (name + description + inputSchema + annotations). */
export interface McpToolDescriptor {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  title?: string;
  annotations?: {
    title?: string;
    readOnlyHint?: boolean;
    destructiveHint?: boolean;
    idempotentHint?: boolean;
    openWorldHint?: boolean;
  };
}

const AGENT_NETWORK_MCP_TOOL_NAMES = [
  "mesh.list_agent_network_workers",
  "mesh.probe_peer",
  "mesh.agent_card.request",
  "mesh.get_agent_card",
] as const;

/** Map mesh ToolDefinitions to MCP tools/list descriptors. */
export function toMcpToolDescriptors(tools: ToolDefinition[]): McpToolDescriptor[] {
  return tools.map((t) => ({
    name: t.name,
    description: t.description,
    inputSchema: t.paramSchema,
    title: t.name,
    annotations: {
      title: t.name,
      readOnlyHint: !t.requiresApproval && !t.isMeshTool,
      destructiveHint: t.requiresApproval,
      openWorldHint: t.isMeshTool,
    },
  }));
}

/** Assigner-facing MCP descriptors (roster / probe / cards / chain.run). */
export function listAgentNetworkMcpTools(opts?: { trustModeEnabled?: boolean }): McpToolDescriptor[] {
  const all = listAgentTools(opts);
  const wanted = new Set<string>(AGENT_NETWORK_MCP_TOOL_NAMES);
  return toMcpToolDescriptors(all.filter((t) => wanted.has(t.name)));
}
