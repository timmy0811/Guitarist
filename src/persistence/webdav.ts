import type { DataFileAdapter } from './dataFile';
import { deleteDeviceValue, DEVICE_KEYS, getDeviceValue, setDeviceValue } from './idb';

/**
 * Connection to a data file on a WebDAV server (Phase 25.1), e.g. the NAS. Used where the File
 * System Access API is missing (phones, tablets, Firefox, Safari). Stored per device.
 */
export interface WebDavConfig {
  /** Full URL of the JSON file, e.g. https://nas.local:5006/guitarist/guitarist-data.json */
  url: string;
  username: string;
  password: string;
}

export class WebDavError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
    this.name = 'WebDavError';
  }
}

/** Accepts http(s) URLs only; returns the normalised URL or null. */
export function parseWebDavUrl(input: string): string | null {
  try {
    const url = new URL(input.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (url.pathname.endsWith('/')) return null; // must point at a file
    url.hash = '';
    return url.toString();
  } catch {
    return null;
  }
}

/** File name shown in Settings ("guitarist-data.json on nas.local"). */
export function webDavDisplayName(url: string): string {
  try {
    const u = new URL(url);
    const file = decodeURIComponent(u.pathname.split('/').pop() || u.pathname);
    return `${file} on ${u.host}`;
  } catch {
    return url;
  }
}

/** Stable 32-bit FNV-1a hash, so an ETag can stand in for the file's "last modified" number. */
export function hashVersion(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * The sync controller compares numbers to see whether the file changed. WebDAV gives an ETag
 * (changes on every write) and a Last-Modified with one-second resolution; the ETag is preferred.
 */
export function versionFromHeaders(headers: Headers): number | null {
  const etag = headers.get('ETag');
  if (etag) return hashVersion(etag.replace(/^W\//, ''));
  const modified = headers.get('Last-Modified');
  if (modified) {
    const t = Date.parse(modified);
    if (!Number.isNaN(t)) return t;
  }
  return null;
}

function authHeader(config: WebDavConfig): Record<string, string> {
  if (!config.username && !config.password) return {};
  const bytes = new TextEncoder().encode(`${config.username}:${config.password}`);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return { Authorization: `Basic ${btoa(binary)}` };
}

function statusMessage(status: number): string {
  if (status === 401 || status === 403) return 'The server refused the user name or password.';
  if (status === 404) return 'The file does not exist on the server.';
  if (status === 409) return 'The folder for the file does not exist on the server.';
  return `The server answered with status ${status}.`;
}

export class WebDavAdapter implements DataFileAdapter {
  constructor(
    readonly config: WebDavConfig,
    private readonly fetchFn: typeof fetch = (...args) => fetch(...args),
  ) {}

  get name() {
    return webDavDisplayName(this.config.url);
  }

  private async request(method: string, init: RequestInit = {}): Promise<Response> {
    let res: Response;
    try {
      res = await this.fetchFn(this.config.url, {
        ...init,
        method,
        cache: 'no-store',
        credentials: 'omit',
        headers: { ...authHeader(this.config), ...(init.headers as Record<string, string>) },
      });
    } catch {
      // fetch only rejects for network and CORS problems.
      throw new WebDavError(
        "Couldn't reach the server. Check the address, that you are online and that the server allows this app (CORS).",
        null,
      );
    }
    if (!res.ok) throw new WebDavError(statusMessage(res.status), res.status);
    return res;
  }

  /** Version without downloading the file (falls back to GET if HEAD gives no version). */
  async stat() {
    const res = await this.request('HEAD');
    const version = versionFromHeaders(res.headers);
    if (version !== null) return { lastModified: version };
    return { lastModified: (await this.read()).lastModified };
  }

  async read() {
    const res = await this.request('GET');
    const text = await res.text();
    return { text, lastModified: versionFromHeaders(res.headers) ?? hashVersion(text) };
  }

  async write(text: string) {
    const res = await this.request('PUT', {
      body: text,
      headers: { 'Content-Type': 'application/json' },
    });
    const version = versionFromHeaders(res.headers);
    if (version !== null) return { lastModified: version };
    // Many servers don't send an ETag with the PUT response; ask for it.
    return this.stat();
  }

  /** True if the file exists; false on 404. Other problems throw. */
  async exists(): Promise<boolean> {
    try {
      await this.request('HEAD');
      return true;
    } catch (e) {
      if (e instanceof WebDavError && e.status === 404) return false;
      throw e;
    }
  }
}

export async function loadWebDavConfig(): Promise<WebDavConfig | undefined> {
  return getDeviceValue<WebDavConfig>(DEVICE_KEYS.webdav);
}

export async function storeWebDavConfig(config: WebDavConfig): Promise<void> {
  await setDeviceValue(DEVICE_KEYS.webdav, config);
}

export async function forgetWebDavConfig(): Promise<void> {
  await deleteDeviceValue(DEVICE_KEYS.webdav);
}
