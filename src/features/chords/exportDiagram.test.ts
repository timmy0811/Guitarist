import { describe, expect, it } from 'vitest';
import { diagramFileName, standaloneSvg } from './exportDiagram';

describe('diagram export', () => {
  it('makes safe file names', () => {
    expect(diagramFileName('C#m7', 'svg')).toBe('chord-Csharpm7.svg');
    expect(diagramFileName('F♯/A♭', 'png')).toBe('chord-Fsharp-Aflat.png');
    expect(diagramFileName('???', 'png')).toBe('chord-diagram.png');
  });

  it('inlines styles, drops classes and hit areas, adds a background', () => {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg') as SVGSVGElement;
    svg.setAttribute('viewBox', '0 0 10 20');
    svg.setAttribute('class', 'x');
    const line = document.createElementNS(NS, 'line');
    line.setAttribute('class', 'string');
    const hit = document.createElementNS(NS, 'rect');
    hit.setAttribute('data-testid', 'fret-0-1');
    svg.append(line, hit);
    document.body.append(svg);
    const out = standaloneSvg(svg);
    expect(out.getAttribute('class')).toBeNull();
    expect(out.querySelector('[data-testid]')).toBeNull();
    expect(out.firstElementChild?.getAttribute('fill')).toBe('#ffffff');
    expect(out.querySelector('line')?.getAttribute('style')).toContain('stroke:');
    svg.remove();
  });
});
