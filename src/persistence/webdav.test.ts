import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyDocument } from '@/model/defaults';
import { useStore } from '@/store';
import { serializeDocument } from './dataFile';
import { SyncController, useSyncStore } from './sync';
import {
  hashVersion,
  parseWebDavUrl,
  versionFromHeaders,
  WebDavAdapter,
  WebDavError,
  webDavDisplayName,
} from './webdav';

/** A tiny in-memory WebDAV server: HEAD/GET/PUT on one URL, ETag per write, optional auth. */
class FakeServer {
  text: string | null = null;
  etag = 0;
  calls: Array<{ method: string; auth: string | null }> = [];
  requireAuth: string | null = null;
  down = false;
  etagOnPut = true;

  fetch: typeof fetch = async (_input, init) => {
    if (this.down) throw new TypeError('Failed to fetch');
    const method = init?.method ?? 'GET';
    const headers = new Headers(init?.headers);
    this.calls.push({ method, auth: headers.get('Authorization') });
    if (this.requireAuth && headers.get('Authorization') !== this.requireAuth)
      return new Response(null, { status: 401 });
    const tag = { ETag: `"v${this.etag}"` };
    if (method === 'PUT') {
      this.text = String(init?.body);
      this.etag += 1;
      return new Response(null, {
        status: 201,
        headers: this.etagOnPut ? { ETag: `"v${this.etag}"` } : {},
      });
    }
    if (this.text === null) return new Response(null, { status: 404 });
    if (method === 'HEAD') return new Response(null, { status: 200, headers: tag });
    return new Response(this.text, { status: 200, headers: tag });
  };
}

const URL_ = 'https://nas.local:5006/guitarist/guitarist-data.json';

describe('webdav helpers', () => {
  it('accepts http(s) file URLs only', () => {
    expect(parseWebDavUrl(` ${URL_} `)).toBe(URL_);
    expect(parseWebDavUrl('ftp://nas/x.json')).toBeNull();
    expect(parseWebDavUrl('https://nas/folder/')).toBeNull();
    expect(parseWebDavUrl('not a url')).toBeNull();
  });

  it('shows file and host', () => {
    expect(webDavDisplayName(URL_)).toBe('guitarist-data.json on nas.local:5006');
  });

  it('derives a version from ETag, else Last-Modified', () => {
    expect(versionFromHeaders(new Headers({ ETag: 'W/"abc"' }))).toBe(hashVersion('"abc"'));
    expect(versionFromHeaders(new Headers({ ETag: '"abc"' }))).not.toBe(
      versionFromHeaders(new Headers({ ETag: '"abd"' })),
    );
    expect(
      versionFromHeaders(new Headers({ 'Last-Modified': 'Mon, 07 Dec 2026 10:00:00 GMT' })),
    ).toBe(Date.UTC(2026, 11, 7, 10));
    expect(versionFromHeaders(new Headers())).toBeNull();
  });
});

describe('WebDavAdapter', () => {
  let server: FakeServer;
  let adapter: WebDavAdapter;
  beforeEach(() => {
    server = new FakeServer();
    adapter = new WebDavAdapter({ url: URL_, username: 'tim', password: 'pä' }, server.fetch);
  });

  it('writes, stats and reads with a changing version', async () => {
    expect(await adapter.exists()).toBe(false);
    const w1 = await adapter.write('{"a":1}');
    expect(await adapter.exists()).toBe(true);
    expect((await adapter.stat()).lastModified).toBe(w1.lastModified);
    const w2 = await adapter.write('{"a":2}');
    expect(w2.lastModified).not.toBe(w1.lastModified);
    expect(await adapter.read()).toEqual({ text: '{"a":2}', lastModified: w2.lastModified });
  });

  it('asks for the version when PUT gives no ETag', async () => {
    server.etagOnPut = false;
    const w = await adapter.write('{}');
    expect(w.lastModified).toBe(hashVersion('"v1"'));
    expect(server.calls.map((c) => c.method)).toEqual(['PUT', 'HEAD']);
  });

  it('sends basic auth (UTF-8) and explains refusals', async () => {
    server.requireAuth = `Basic ${btoa('tim:pÃ¤')}`;
    await adapter.write('{}');
    const wrong = new WebDavAdapter({ url: URL_, username: 'x', password: 'y' }, server.fetch);
    await expect(wrong.read()).rejects.toMatchObject({ status: 401 });
  });

  it('reports network/CORS failures', async () => {
    server.down = true;
    await expect(adapter.stat()).rejects.toBeInstanceOf(WebDavError);
    await expect(adapter.stat()).rejects.toMatchObject({ status: null });
  });
});

describe('SyncController with a server', () => {
  let server: FakeServer;
  beforeEach(() => {
    server = new FakeServer();
    vi.stubGlobal('fetch', server.fetch);
    useStore.setState({
      doc: createEmptyDocument(),
      hydrated: true,
      dirty: false,
      undoSnapshot: null,
    });
    useSyncStore.setState({ status: 'none', kind: null, fileName: null });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('creates the file from local data when it does not exist', async () => {
    const ctl = new SyncController(async () => undefined);
    useStore.getState().actions.addSong({ title: 'Mine', url: 'https://a.b', chordIds: [] });
    const picked = await ctl.connectServer({ url: URL_, username: '', password: '' });
    expect(picked).toBeNull();
    expect(JSON.parse(server.text!).songs[0].title).toBe('Mine');
    expect(useSyncStore.getState()).toMatchObject({ kind: 'webdav', status: 'saved' });
    ctl.stopWatching();
  });

  it('opens an existing file after confirmation and syncs changes back', async () => {
    const remote = createEmptyDocument();
    remote.songs.push({
      id: 's1',
      title: 'Remote',
      url: 'https://x.y',
      chordIds: [],
      createdAt: remote.updatedAt,
    });
    server.text = serializeDocument(remote);
    const ctl = new SyncController(async () => undefined);
    const picked = await ctl.connectServer({ url: URL_, username: '', password: '' });
    expect(picked?.doc.songs[0]?.title).toBe('Remote');
    await ctl.openFile(picked!);
    expect(useStore.getState().doc.songs[0]?.title).toBe('Remote');

    useStore.getState().actions.addSong({ title: 'Phone', url: 'https://p.q', chordIds: [] });
    await ctl.check();
    expect(JSON.parse(server.text!).songs.map((s: { title: string }) => s.title)).toContain(
      'Phone',
    );
    ctl.stopWatching();
  });
});
