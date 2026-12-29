/**
 * Simulates a desktop upgrade from bumping VERSION to an installed app fetching
 * the update, in a throwaway copy of the repo with a fake GitHub and a test key.
 */
import { spawnSync } from "node:child_process"
import { createHash, createPublicKey, verify } from "node:crypto"
import {
  chmodSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { tmpdir } from "node:os"
import { basename, dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

const repoRoot = fileURLToPath(new URL("../../..", import.meta.url))
const REPO = "allenpeng0705/EnvoyMesh"
const PREFIX = "envoymesh"
const APP = "apps/tauri"
const CONF = `${APP}/src-tauri/tauri.conf.json`
const tagFor = (version: string) => `EnvoyMesh-${version.replaceAll(".", "-")}`
const windowsName = (version: string) => `${PREFIX}-desktop-${version}-windows-x64.exe`
const APK = "envoygo-android.apk"

const cliHome = ["", APP].find((dir) => existsSync(join(repoRoot, dir, "node_modules/@tauri-apps/cli/tauri.js")))
const mac = process.platform === "darwin"
const cpu = process.arch === "arm64" ? "aarch64" : "x86_64"

type Manifest = { version: string; notes: string; pub_date: string; platforms: Record<string, { url: string; signature: string }> }
type FakeRelease = { tag: string; title: string; notes: string; isDraft: boolean; isPrerelease: boolean; uploaded: string[] }

let work = ""
let sandbox = ""
let release = ""
let github = ""
let conf: { version: string; productName: string; identifier: string; plugins: { updater: { pubkey: string; endpoints: string[] } } }
let installed = ""
let next = ""
let env: NodeJS.ProcessEnv = {}
let server: Server
let origin = ""

const readJson = <T>(file: string): T => JSON.parse(readFileSync(file, "utf8"))
const writeJson = (file: string, value: unknown) => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`)
const releases = () => readJson<Record<string, FakeRelease>>(join(github, "releases.json"))

function copy(path: string) {
  mkdirSync(dirname(join(sandbox, path)), { recursive: true })
  copyFileSync(join(repoRoot, path), join(sandbox, path))
}

function run(cmd: string, args: string[], extra: NodeJS.ProcessEnv = {}) {
  const result = spawnSync(cmd, args, { cwd: sandbox, env: { ...env, ...extra }, encoding: "utf8" })
  return { code: result.status, output: `${result.stdout ?? ""}${result.stderr ?? ""}` }
}

function must(cmd: string, args: string[]) {
  const result = run(cmd, args)
  expect(result.code, result.output).toBe(0)
  return result.output
}

function windowsInstaller(version: string) {
  return Buffer.concat([
    Buffer.from("MZ"),
    Buffer.from(`ProductName\0\0${conf.productName}\0\0ProductVersion\0\0${version}\0`, "utf16le"),
  ])
}

function appImage() {
  const image = Buffer.alloc(64)
  Buffer.from("7f454c46", "hex").copy(image)
  image.writeUInt16LE(cpu === "aarch64" ? 183 : 62, 18)
  return image
}

function macInstaller(version: string, target: string) {
  const source = join(work, `dmg-${version}`)
  const contents = join(source, `${conf.productName}.app/Contents`)
  mkdirSync(join(contents, "MacOS"), { recursive: true })
  writeFileSync(
    join(contents, "Info.plist"),
    `<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleShortVersionString</key><string>${version}</string>
<key>CFBundleIdentifier</key><string>${conf.identifier}</string>
<key>CFBundleExecutable</key><string>app</string>
</dict></plist>
`,
  )
  // Just the Mach-O header, which is all `lipo -archs` reads.
  const header = Buffer.alloc(32)
  header.writeUInt32LE(0xfeedfacf, 0)
  header.writeUInt32LE(cpu === "aarch64" ? 0x0100000c : 0x01000007, 4)
  header.writeUInt32LE(2, 12)
  writeFileSync(join(contents, "MacOS/app"), header, { mode: 0o755 })
  must("hdiutil", ["makehybrid", "-quiet", "-hfs", "-o", target, source])
}

function makeKey(dir: string) {
  const key = join(dir, `${PREFIX}.key`)
  mkdirSync(dir, { recursive: true })
  must(process.execPath, [join(sandbox, cliHome!, "node_modules/@tauri-apps/cli/tauri.js"), "signer", "generate", "--ci", "-p", "test", "-w", key])
  writeFileSync(`${key}.password`, "test")
  return readFileSync(`${key}.pub`, "utf8").trim()
}

function installFakeGh() {
  const bin = join(work, "bin")
  mkdirSync(bin)
  writeJson(join(github, "releases.json"), {})
  writeFileSync(
    join(bin, "gh"),
    `#!${process.execPath}
const fs = require("node:fs")
const path = require("node:path")
const root = ${JSON.stringify(github)}
const state = path.join(root, "releases.json")
const all = JSON.parse(fs.readFileSync(state, "utf8"))
const [, action, tag, , repo, ...rest] = process.argv.slice(2)
if (repo !== ${JSON.stringify(REPO)}) { console.error("wrong repo " + repo); process.exit(2) }
if (action === "view") {
  if (!all[tag]) { console.error("release not found"); process.exit(1) }
  console.log(JSON.stringify({ isDraft: all[tag].isDraft, isPrerelease: all[tag].isPrerelease }))
} else if (action === "create") {
  all[tag] = { tag, title: rest[rest.indexOf("--title") + 1], notes: rest[rest.indexOf("--notes") + 1], isDraft: rest.includes("--draft"), isPrerelease: false, uploaded: [] }
  fs.mkdirSync(path.join(root, tag))
} else if (action === "upload") {
  for (const file of rest.filter((arg) => arg !== "--clobber")) {
    fs.copyFileSync(file, path.join(root, tag, path.basename(file)))
    all[tag].uploaded.push(path.basename(file))
  }
} else { console.error("unexpected " + action); process.exit(2) }
fs.writeFileSync(state, JSON.stringify(all))
`,
  )
  chmodSync(join(bin, "gh"), 0o755)
  return bin
}

function publish(tag: string) {
  const all = releases()
  all[tag].isDraft = false
  writeJson(join(github, "releases.json"), all)
}

/** Serves published fake releases at GitHub's download paths. */
function serveGitHub() {
  server = createServer((req, res) => {
    const path = decodeURIComponent(req.url ?? "")
    const all = releases()
    const latest = Object.values(all).filter((r) => !r.isDraft && !r.isPrerelease).at(-1)
    const prefix = `/${REPO}/releases/`
    let match = path.startsWith(prefix) ? path.slice(prefix.length).split("/") : []
    if (match[0] === "latest") match = latest ? [match[1], latest.tag, ...match.slice(2)] : []
    const [kind, tag, file] = match
    const asset = kind === "download" && all[tag] && !all[tag].isDraft && file ? join(github, tag, basename(file)) : ""
    if (!asset || !existsSync(asset)) {
      res.writeHead(404).end()
      return
    }
    res.writeHead(200).end(readFileSync(asset))
  })
  return new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => {
      origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
      resolve()
    }),
  )
}

async function download(url: string) {
  expect(url.startsWith("https://github.com/")).toBe(true)
  const response = await fetch(url.replace("https://github.com", origin))
  return response.ok ? Buffer.from(await response.arrayBuffer()) : null
}

/** Minisign check as the Tauri updater does it. */
function signedBy(pubkey: string, signature: string, data: Buffer) {
  const lines = (value: string) => Buffer.from(value, "base64").toString("utf8").split("\n")
  const publicBytes = Buffer.from(lines(pubkey)[1], "base64")
  const [, body, comment, global] = lines(signature)
  const sigBytes = Buffer.from(body, "base64")
  if (!sigBytes.subarray(2, 10).equals(publicBytes.subarray(2, 10))) return false
  const key = createPublicKey({
    key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), publicBytes.subarray(10, 42)]),
    format: "der",
    type: "spki",
  })
  const signatureBytes = sigBytes.subarray(10, 74)
  const message = sigBytes.toString("ascii", 0, 2) === "ED" ? createHash("blake2b512").update(data).digest() : data
  const trusted = Buffer.from(comment.replace("trusted comment: ", ""))
  return verify(null, message, key, signatureBytes) && verify(null, Buffer.concat([signatureBytes, trusted]), key, Buffer.from(global, "base64"))
}

const newer = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true }) > 0

/** What an installed app does when it checks for and downloads an update. */
async function checkForUpdate(version: string, platform: string) {
  const { endpoints, pubkey } = conf.plugins.updater
  const body = await download(endpoints[0])
  if (!body) return null
  const manifest = JSON.parse(body.toString("utf8")) as Manifest
  const entry = manifest.platforms[platform]
  if (!entry || !newer(manifest.version, version)) return null
  const bytes = await download(entry.url)
  if (!bytes) throw new Error(`missing ${entry.url}`)
  if (!signedBy(pubkey, entry.signature, bytes)) throw new Error("bad signature")
  return { version: manifest.version, notes: manifest.notes, file: basename(entry.url), bytes }
}

describe.skipIf(process.platform === "win32" || cliHome === undefined)("desktop upgrade workflow", () => {
  const releaseSh = (...args: string[]) =>
    run("bash", [join(sandbox, "scripts/release.sh"), ...(mac ? [] : ["--allow-missing"]), ...args])

  beforeAll(async () => {
    work = realpathSync(mkdtempSync(join(tmpdir(), `${PREFIX}-upgrade-`)))
    sandbox = join(work, "repo")
    release = join(sandbox, "release")
    github = join(work, "github")
    mkdirSync(release, { recursive: true })
    mkdirSync(github)

    env = { ...process.env, HOME: work, TAURI_UPDATER_KEY_DIR: join(work, "keys") }
    for (const key of Object.keys(env)) {
      if (key.startsWith("TAURI_SIGNING_") || ["TAURI_UPDATER_KEY_PATH", "OUT_DIR", "ENVOYMESH_RELEASE_TAG", "npm_command"].includes(key)) {
        delete env[key]
      }
    }

    for (const path of [
      "VERSION",
      "package.json",
      "scripts/release.sh",
      "scripts/prepare-desktop-update.mjs",
      "scripts/sync-version.mjs",
      `${APP}/src-tauri/Cargo.toml`,
      `${APP}/src-tauri/Cargo.lock`,
      `${APP}/src-tauri/tauri.conf.json`,
      `${APP}/src-tauri/tauri.conf.full.json`,
      `${APP}/src-tauri/tauri.conf.slim.json`,
      "packages/protocol/src/version.ts",
      "packages/api/src/version.ts",
      "packages/openclaw-runtime/src/index.ts",
      "packages/local-store/src/capability-manifest-store.ts",
      "packages/openclaw-runtime/test/index.test.ts",
    ]) {
      copy(path)
    }
    mkdirSync(join(sandbox, cliHome!), { recursive: true })
    symlinkSync(join(repoRoot, cliHome!, "node_modules"), join(sandbox, cliHome!, "node_modules"), "dir")

    const pubkey = makeKey(join(work, "keys"))
    for (const name of readdirSync(join(sandbox, APP, "src-tauri")).filter((n) => n.startsWith("tauri.conf"))) {
      const file = join(sandbox, APP, "src-tauri", name)
      const value = readJson<typeof conf>(file)
      if (value.plugins?.updater) value.plugins.updater.pubkey = pubkey
      writeJson(file, value)
    }
    env.PATH = `${installFakeGh()}:${dirname(process.execPath)}:${process.env.PATH}`
    conf = readJson(join(sandbox, CONF))
    installed = conf.version
    const parts = installed.split(".").map(Number)
    parts[2] += 1
    next = parts.join(".")
    await serveGitHub()

    // 1. Bump the version.
    writeFileSync(join(sandbox, "VERSION"), `${next}\n`)
    must(process.execPath, ["scripts/sync-version.mjs"])

    // 2. Collect installers, leaving an old one in the folder.
    writeFileSync(join(release, windowsName(installed)), windowsInstaller(installed))
    writeFileSync(join(release, windowsName(next)), windowsInstaller(next))
    writeFileSync(join(release, APK), Buffer.from("PK\u0003\u0004apk"))
    if (mac) macInstaller(next, join(release, `${PREFIX}-desktop-${next}-macos-${process.arch}.dmg`))
  })

  afterAll(async () => {
    if (server) await new Promise((resolve) => server.close(resolve))
    if (work) rmSync(work, { recursive: true, force: true })
  })

  it("prepares, uploads and serves the next version to an older app", async () => {
    const tag = tagFor(next)
    const prepared = releaseSh("--notes", "Faster startup")
    expect(prepared.code, prepared.output).toBe(0)
    expect(prepared.output).toContain("Ignoring 1 file(s) from other versions.")
    expect(prepared.output).toContain(`Upload these files to the GitHub Release tagged ${tag}:`)

    const manifest = readJson<Manifest>(join(release, "latest.json"))
    expect(manifest).toMatchObject({ version: next, notes: "Faster startup" })
    expect(Number.isNaN(Date.parse(manifest.pub_date))).toBe(false)
    const expected = [windowsName(next), APK, "latest.json"]
    expect(Object.keys(manifest.platforms).sort()).toEqual(mac ? [`darwin-${cpu}`, "windows-x86_64"] : ["windows-x86_64"])
    if (mac) {
      const base = `${PREFIX}-desktop-${next}-macos-${process.arch}`
      expected.push(`${base}.dmg`, `${base}.app.tar.gz`)
    }
    for (const file of expected) expect(prepared.output).toContain(join(release, file))

    const uploaded = releaseSh("--upload")
    expect(uploaded.code, uploaded.output).toBe(0)
    expect(uploaded.output).toContain(`Publish Release ${tag} and mark it Latest`)
    const draft = releases()[tag]
    expect(draft).toMatchObject({ title: `EnvoyMesh-${next}`, notes: "Faster startup", isDraft: true })
    expect([...draft.uploaded].sort()).toEqual([...expected].sort())
    expect(draft.uploaded.at(-1)).toBe("latest.json")

    // A draft is not offered to installed apps.
    expect(await checkForUpdate(installed, "windows-x86_64")).toBeNull()
    publish(tag)

    const windows = await checkForUpdate(installed, "windows-x86_64")
    expect(windows).toMatchObject({ version: next, notes: "Faster startup", file: windowsName(next) })
    expect(windows!.bytes.equals(windowsInstaller(next))).toBe(true)
    expect(await checkForUpdate(next, "windows-x86_64")).toBeNull()

    if (mac) {
      const update = await checkForUpdate(installed, `darwin-${cpu}`)
      expect(update?.file).toMatch(/\.app\.tar\.gz$/)
      const unpacked = join(work, "unpacked")
      mkdirSync(unpacked)
      writeFileSync(join(unpacked, "update.tar.gz"), update!.bytes)
      must("tar", ["-xzf", join(unpacked, "update.tar.gz"), "-C", unpacked])
      const contents = join(unpacked, `${conf.productName}.app/Contents`)
      expect(must("plutil", ["-extract", "CFBundleShortVersionString", "raw", join(contents, "Info.plist")]).trim()).toBe(next)
      expect(existsSync(join(contents, "MacOS/app"))).toBe(true)
    }

    // A changed download is rejected.
    const asset = join(github, tag, windowsName(next))
    writeFileSync(asset, Buffer.concat([readFileSync(asset), Buffer.from("x")]))
    await expect(checkForUpdate(installed, "windows-x86_64")).rejects.toThrow("bad signature")

    // Uploading again replaces the published files.
    const again = releaseSh("--upload")
    expect(again.code, again.output).toBe(0)
    expect(again.output).toContain("is already published")
    expect(releases()[tagFor(next)].isDraft).toBe(false)
    expect(await checkForUpdate(installed, "windows-x86_64")).not.toBeNull()

    // An optional Linux AppImage is offered; a .deb is left out.
    const name = `${PREFIX}-desktop-${next}-linux-${process.arch}.AppImage`
    writeFileSync(join(release, name), appImage())
    writeFileSync(join(release, `${PREFIX}-desktop-${next}-linux-${process.arch}.deb`), "!<arch>\ndebian-binary")
    const result = releaseSh("--upload")
    expect(result.code, result.output).toBe(0)
    expect((await checkForUpdate(installed, `linux-${cpu}`))?.file).toBe(name)
    expect(releases()[tagFor(next)].uploaded).not.toContain(`${PREFIX}-desktop-${next}-linux-${process.arch}.deb`)
  })

  it("refuses another signing key and leaves no stale latest.json", () => {
    const other = join(work, "other-keys")
    makeKey(other)
    const dir = join(work, "copy")
    cpSync(release, dir, { recursive: true })
    const result = run(process.execPath, ["scripts/prepare-desktop-update.mjs", "--release", "--allow-missing", "--dir", dir], {
      TAURI_UPDATER_KEY_DIR: other,
    })
    expect(result.code).toBe(1)
    expect(result.output).toContain("does not match plugins.updater.pubkey")
    expect(existsSync(join(dir, "latest.json"))).toBe(false)
  })
})

describe("desktop update settings", () => {
  it("checks the same GitHub repo the release script uploads to", () => {
    const real = readJson<typeof conf>(join(repoRoot, CONF))
    expect(real.plugins.updater.endpoints).toEqual([`https://github.com/${REPO}/releases/latest/download/latest.json`])
    expect(readFileSync(join(repoRoot, "scripts/prepare-desktop-update.mjs"), "utf8")).toContain(`const REPO = "${REPO}";`)
    const key = Buffer.from(real.plugins.updater.pubkey, "base64").toString("utf8").split("\n")[1]
    expect(Buffer.from(key, "base64")).toHaveLength(42)
  })
})
