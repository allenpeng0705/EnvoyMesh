import { join, resolve } from "node:path";

import { profileDirIn, resolveHomeDir } from "@envoymesh/node-core";

import { resolveWebSearchProviderFromSkillSlug } from "../openclaw-gateway-config.js";
import { bridgeConfigFile, legacyBridgeConfigFile, patchBridgeConfigFile, readJsonRecord, skillKeysOf } from "./settings.js";

const keyId = (slug: string) => resolveWebSearchProviderFromSkillSlug(slug)?.providerId ?? slug.trim().toLowerCase();

/** Older builds saved search keys under ./data/default no matter which profile was active. */
export function legacyBridgeConfigCandidates(cwd = process.cwd()): string[] {
  const dir = resolve(cwd);
  const repo = resolve(dir, "..", "..");
  const dirs = join(repo, "apps", "node") === dir ? [dir, repo] : [dir, join(dir, "apps", "node")];
  return dirs.map((candidate) => legacyBridgeConfigFile(candidate));
}

/** Only the user's own profile inherits the old settings, so test and extra profiles stay clean. */
export function isLegacyWebSearchOwner(profileDir: string, env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.ENVOYMESH_NODE_BUNDLE_DIR) || resolve(profileDir) === profileDirIn(resolveHomeDir({ env }));
}

/** Carry settings saved in the old location into the active profile once. */
export async function migrateLegacyWebSearchSettings(
  profileDir: string,
  candidates = legacyBridgeConfigCandidates(),
): Promise<boolean> {
  const target = bridgeConfigFile(profileDir);
  if ((await readJsonRecord(target))?.webSearchMigrated === true) return false;
  let migrated = false;
  for (const file of candidates) {
    if (resolve(file) === target) continue;
    const legacy = await readJsonRecord(file);
    if (!legacy) continue;
    const legacyKeys = Object.entries(skillKeysOf(legacy)).filter(([, key]) => key.trim());
    const token = typeof legacy.clawhubToken === "string" && legacy.clawhubToken.trim() ? legacy.clawhubToken : undefined;
    const enabled = typeof legacy.webSearchEnabled === "boolean" ? legacy.webSearchEnabled : undefined;
    if (!legacyKeys.length && !token && enabled === undefined) continue;
    await patchBridgeConfigFile(profileDir, (current) => {
      const keys = { ...skillKeysOf(current) };
      const present = new Set(Object.entries(keys).filter(([, key]) => key.trim()).map(([slug]) => keyId(slug)));
      for (const [slug, key] of legacyKeys) {
        if (present.has(keyId(slug))) continue;
        keys[slug] = key;
        present.add(keyId(slug));
      }
      return {
        webSearchMigrated: true,
        ...(Object.keys(keys).length ? { skillApiKeys: keys } : {}),
        ...(token && !current.clawhubToken ? { clawhubToken: token } : {}),
        ...(enabled !== undefined && current.webSearchEnabled === undefined ? { webSearchEnabled: enabled } : {}),
      };
    });
    migrated = true;
  }
  return migrated;
}
