import { html, nothing, type TemplateResult } from 'lit';

const SVG_NS = 'http://www.w3.org/2000/svg';

const ALLOWED_SVG_TAGS = new Set([
  'svg',
  'g',
  'path',
  'circle',
  'rect',
  'line',
  'polyline',
  'polygon',
  'ellipse',
  'defs',
  'lineargradient',
  'radialgradient',
  'stop',
  'clippath',
  'mask',
  'pattern',
  'symbol',
  'title',
  'desc',
  'text',
  'tspan',
]);

function isDangerousAttrValue(name: string, rawValue: string): boolean {
  const normalized = rawValue.replace(/[\u0000-\u0020\u007f]+/g, '').toLowerCase();
  if (
    normalized.includes('javascript:') ||
    normalized.includes('vbscript:') ||
    normalized.includes('data:text/html')
  ) {
    return true;
  }
  if (
    name === 'style' &&
    (normalized.includes('expression(') || /url\((?!#)/i.test(normalized))
  ) {
    return true;
  }
  return false;
}

function sanitizeSvg(rawSvg: string): Element | null {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawSvg.trim(), 'image/svg+xml');
    if (doc.querySelector('parsererror')) return null;

    const svg = doc.documentElement;
    if (
      !svg ||
      svg.namespaceURI !== SVG_NS ||
      svg.localName.toLowerCase() !== 'svg'
    ) {
      return null;
    }

    const walk = (el: Element) => {
      for (const child of Array.from(el.children)) {
        if (
          child.namespaceURI !== SVG_NS ||
          !ALLOWED_SVG_TAGS.has(child.localName.toLowerCase())
        ) {
          child.remove();
          continue;
        }
        walk(child);
      }

      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const localName = attr.localName.toLowerCase();
        if (
          name.startsWith('on') ||
          localName === 'href' ||
          isDangerousAttrValue(localName, attr.value)
        ) {
          el.removeAttribute(attr.name);
        }
      }
    };

    walk(svg);

    svg.setAttribute('width', '100%');
    svg.setAttribute('height', '100%');
    if (!svg.hasAttribute('fill')) {
      svg.setAttribute('fill', 'currentColor');
    }

    return document.importNode(svg, true);
  } catch {
    return null;
  }
}

export function renderIcon(icon?: string): TemplateResult | typeof nothing {
  if (!icon) return nothing;
  const trimmed = icon.trim();
  if (!trimmed) return nothing;

  // 1. Inline <svg> (rendered directly as a sanitized DOM node, never reparsed)
  if (trimmed.toLowerCase().startsWith('<svg')) {
    const cleanSvg = sanitizeSvg(trimmed);
    if (!cleanSvg) return nothing;
    return html`<span class="atgr-svg-icon">${cleanSvg}</span>`;
  }

  // 2. Image URL or Base64 data URI
  if (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/local/') ||
    trimmed.startsWith('/api/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../')
  ) {
    return html`<img class="atgr-img-icon" src=${trimmed} draggable="false" alt="" />`;
  }

  // 3. Home Assistant icon (mdi:*, phu:*, si:*, etc.)
  return html`<ha-icon .icon=${trimmed}></ha-icon>`;
}
