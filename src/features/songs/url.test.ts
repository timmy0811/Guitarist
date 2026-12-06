import { describe, expect, it } from 'vitest';
import { normalizeSongUrl } from './url';

describe('normalizeSongUrl', () => {
  it.each([
    ['https://example.com/song', 'https://example.com/song'],
    ['http://tabs.example.org/a?b=1', 'http://tabs.example.org/a?b=1'],
    ['example.com/x', 'https://example.com/x'],
    ['  www.ultimate-guitar.com  ', 'https://www.ultimate-guitar.com/'],
    ['HTTPS://Example.com', 'https://example.com/'],
  ])('%s → %s', (input, url) => {
    expect(normalizeSongUrl(input)).toEqual({ ok: true, url });
  });

  it.each([
    ['', /Enter a web address/],
    ['javascript:alert(1)', /Only http and https/],
    ['ftp://example.com', /Only http and https/],
    ['mailto:a@b.c', /Only http and https/],
    ['not a url', /valid web address/],
    ['wonderwall', /valid web address/],
  ])('rejects %s', (input, error) => {
    const r = normalizeSongUrl(input);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(error);
  });
});
