export type UrlResult = { ok: true; url: string } | { ok: false; error: string };

/** Accepts only http/https; adds https:// when the scheme is missing (FR-SONG-02). */
export function normalizeSongUrl(input: string): UrlResult {
  const raw = input.trim();
  if (!raw) return { ok: false, error: 'Enter a web address.' };
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw);
  const candidate = hasScheme ? raw : `https://${raw}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return { ok: false, error: 'Enter a valid web address, e.g. https://example.com/song.' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { ok: false, error: 'Only http and https addresses are allowed.' };
  }
  if (!url.hostname.includes('.') && url.hostname !== 'localhost') {
    return { ok: false, error: 'Enter a valid web address, e.g. https://example.com/song.' };
  }
  return { ok: true, url: url.href };
}
