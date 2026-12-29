/**
 * Anonymous page fetch that refuses local and private-network addresses.
 * The address check runs inside the socket lookup, so DNS rebinding cannot
 * swap in a private address after validation.
 */
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { pipeline, type Readable } from "node:stream";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";

import type { WebPage } from "./types.js";

const MAX_BYTES = 1_500_000;
const MAX_REDIRECTS = 5;
const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const blocked = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["224.0.0.0", 3],
] as const) {
  blocked.addSubnet(net, prefix, "ipv4");
}
for (const [net, prefix] of [
  ["::", 96],
  ["fc00::", 7],
  ["fe80::", 10],
  ["fec0::", 10],
  ["ff00::", 8],
  ["64:ff9b::", 96],
  ["2002::", 16],
] as const) {
  blocked.addSubnet(net, prefix, "ipv6");
}

export function isBlockedAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 0) return true;
  return blocked.check(address, family === 4 ? "ipv4" : "ipv6");
}

export function assertPublicUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("invalid URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("only http(s) pages can be opened");
  if (url.username || url.password) throw new Error("URLs with credentials are blocked");
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (isIP(host)) {
    if (isBlockedAddress(host)) throw new Error(`private address blocked: ${host}`);
  } else if (!host.includes(".") || /(?:^|\.)(?:localhost|local|internal|home\.arpa)$/.test(host)) {
    throw new Error(`local host blocked: ${host}`);
  }
  return url;
}

const guardedLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { all: true, family: options.family }, (err, addresses: LookupAddress[]) => {
    if (err) {
      callback(err, "");
      return;
    }
    if (addresses.length === 0 || addresses.some((entry) => isBlockedAddress(entry.address))) {
      callback(new Error(`private address blocked for ${hostname}`), "");
      return;
    }
    if (options.all) callback(null, addresses);
    else callback(null, addresses[0]!.address, addresses[0]!.family);
  });
};

function decoded(res: http.IncomingMessage): Readable {
  const encoding = String(res.headers["content-encoding"] ?? "").toLowerCase();
  const transform =
    encoding === "gzip" || encoding === "x-gzip"
      ? createGunzip()
      : encoding === "deflate"
        ? createInflate()
        : encoding === "br"
          ? createBrotliDecompress()
          : undefined;
  if (!transform) return res;
  return pipeline(res, transform, () => undefined);
}

function decodeBody(bytes: Buffer, contentType: string): string {
  const charset =
    /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ??
    /<meta[^<>]+charset=["']?([\w-]+)/i.exec(bytes.subarray(0, 2048).toString("latin1"))?.[1] ??
    "utf-8";
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

type Hop = { page: WebPage } | { redirect: string };

function requestOnce(url: URL, signal: AbortSignal, headers: Record<string, string>): Promise<Hop> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const req = client.request(url, { method: "GET", headers, signal, lookup: guardedLookup, agent: false }, (res) => {
      res.on("error", reject);
      const status = res.statusCode ?? 0;
      const location = res.headers.location;
      if (status >= 300 && status < 400 && location) {
        res.destroy();
        resolve({ redirect: URL.canParse(location, url) ? new URL(location, url).href : location });
        return;
      }
      const contentType = String(res.headers["content-type"] ?? "");
      if (contentType && !/text\/|html|xml|json/i.test(contentType)) {
        res.destroy();
        reject(new Error(`unsupported page type: ${contentType}`));
        return;
      }
      const chunks: Buffer[] = [];
      let size = 0;
      const stream = decoded(res);
      const finish = () => resolve({ page: { url: url.href, status, contentType, body: decodeBody(Buffer.concat(chunks), contentType) } });
      stream.on("data", (chunk: Buffer) => {
        const room = MAX_BYTES - size;
        chunks.push(chunk.length > room ? chunk.subarray(0, room) : chunk);
        size += Math.min(chunk.length, room);
        if (size >= MAX_BYTES) {
          finish();
          res.destroy();
          stream.destroy();
        }
      });
      stream.on("end", finish);
      stream.on("error", reject);
    });
    req.on("error", reject);
    req.end();
  });
}

export async function fetchPublicPage(raw: string, timeoutMs: number, acceptLanguage?: string): Promise<WebPage> {
  const signal = AbortSignal.timeout(Math.max(1, Math.floor(timeoutMs)));
  const headers = {
    "User-Agent": USER_AGENT,
    Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
    "Accept-Language": acceptLanguage ?? "en-US,en;q=0.9",
    "Accept-Encoding": "gzip, deflate, br",
  };
  let next = raw;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const result = await requestOnce(assertPublicUrl(next), signal, headers);
    if ("page" in result) return result.page;
    next = result.redirect;
  }
  throw new Error("too many redirects");
}
