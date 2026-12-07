/**
 * FR-DIA-10: save a chord diagram as SVG or PNG (e.g. for a printed cheat sheet). The diagram is
 * styled with CSS classes and theme variables, so the export copies the computed styles inline
 * and adds a white background.
 */

const STYLE_PROPS = [
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-linecap',
  'stroke-opacity',
  'opacity',
  'font-family',
  'font-size',
  'font-weight',
  'dominant-baseline',
  'text-anchor',
  'visibility',
] as const;

/** Clone of `svg` with computed styles inlined, hit areas and cursors removed. */
export function standaloneSvg(svg: SVGSVGElement, background = '#ffffff'): SVGSVGElement {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const src = [svg, ...svg.querySelectorAll('*')];
  const dst = [clone, ...clone.querySelectorAll('*')];
  src.forEach((el, i) => {
    const target = dst[i] as SVGElement;
    const cs = getComputedStyle(el);
    const style = STYLE_PROPS.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(';');
    target.setAttribute('style', style);
    target.removeAttribute('class');
  });
  clone
    .querySelectorAll('[data-testid^="fret-"], [data-testid^="header-"]')
    .forEach((n) => n.remove());
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.removeAttribute('role');
  clone.removeAttribute('aria-label');
  const box = svg.viewBox.baseVal;
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('x', String(box.x));
  bg.setAttribute('y', String(box.y));
  bg.setAttribute('width', String(box.width));
  bg.setAttribute('height', String(box.height));
  bg.setAttribute('fill', background);
  clone.insertBefore(bg, clone.firstChild);
  return clone;
}

export function svgText(svg: SVGSVGElement): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(standaloneSvg(svg))}\n`;
}

/** "C#m7" → "chord-Csharp-m7" (safe file names). */
export function diagramFileName(title: string, ext: 'svg' | 'png'): string {
  const safe = title
    .replace(/♯|#/g, 'sharp')
    .replace(/♭/g, 'flat')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `chord-${safe || 'diagram'}.${ext}`;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSvg(svg: SVGSVGElement, title: string) {
  download(new Blob([svgText(svg)], { type: 'image/svg+xml' }), diagramFileName(title, 'svg'));
}

/** Renders the SVG at `scale`× its displayed size into a PNG. */
export async function downloadPng(svg: SVGSVGElement, title: string, scale = 4) {
  const { width, height } = svg.getBoundingClientRect();
  const url = URL.createObjectURL(new Blob([svgText(svg)], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Could not render the diagram'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No canvas');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
    if (!blob) throw new Error('Could not create the image');
    download(blob, diagramFileName(title, 'png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}
