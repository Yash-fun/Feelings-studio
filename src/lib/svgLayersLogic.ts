export interface SvgLayerInfo {
  id: string;
  label: string;
  visible: boolean;
  index: number;
  primaryFill: string;
  primaryStroke: string;
  elementCount: number;
}

export interface SvgTextNodeInfo {
  index: number;
  layerId: string;
  text: string;
}

export const STARTER_LAYERED_SCENE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
  <g id="layer-sky" data-layer-name="Sunlit Sky">
    <rect x="0" y="0" width="800" height="500" fill="#EFF6FF" />
    <circle cx="660" cy="96" r="52" fill="#FDE047" stroke="#F59E0B" stroke-width="4" />
    <ellipse cx="180" cy="96" rx="76" ry="30" fill="#FFFFFF" stroke="#BFDBFE" stroke-width="3" />
    <ellipse cx="230" cy="88" rx="48" ry="26" fill="#FFFFFF" />
  </g>
  <g id="layer-hills" data-layer-name="Paper Hills">
    <path d="M0 360 Q 200 260 440 350 T 800 330 L 800 500 L 0 500 Z" fill="#BBF7D0" stroke="#22C55E" stroke-width="3" />
    <path d="M0 400 Q 260 320 560 410 T 800 390 L 800 500 L 0 500 Z" fill="#86EFAC" stroke="#16A34A" stroke-width="3" />
  </g>
  <g id="layer-blocks" data-layer-name="Duplo Bridge">
    <rect x="130" y="310" width="120" height="56" rx="8" fill="#EF4444" stroke="#991B1B" stroke-width="3" />
    <rect x="148" y="294" width="28" height="16" rx="4" fill="#EF4444" stroke="#991B1B" stroke-width="3" />
    <rect x="204" y="294" width="28" height="16" rx="4" fill="#EF4444" stroke="#991B1B" stroke-width="3" />
    <rect x="250" y="310" width="130" height="56" rx="8" fill="#3B82F6" stroke="#1E40AF" stroke-width="3" />
    <rect x="268" y="294" width="28" height="16" rx="4" fill="#3B82F6" stroke="#1E40AF" stroke-width="3" />
    <rect x="334" y="294" width="28" height="16" rx="4" fill="#3B82F6" stroke="#1E40AF" stroke-width="3" />
  </g>
  <g id="layer-character" data-layer-name="Clay Owl Friend">
    <ellipse cx="480" cy="336" rx="58" ry="68" fill="#FDBA74" stroke="#C2410C" stroke-width="4" />
    <circle cx="458" cy="316" r="14" fill="#FFFFFF" stroke="#1F2937" stroke-width="3" />
    <circle cx="502" cy="316" r="14" fill="#FFFFFF" stroke="#1F2937" stroke-width="3" />
    <circle cx="460" cy="316" r="6" fill="#1F2937" />
    <circle cx="500" cy="316" r="6" fill="#1F2937" />
    <polygon points="480,326 470,342 490,342" fill="#F59E0B" stroke="#92400E" stroke-width="2" />
    <path d="M460 356 Q 480 374 500 356" fill="none" stroke="#9A3412" stroke-width="4" stroke-linecap="round" />
  </g>
  <g id="layer-banner" data-layer-name="Story Banner">
    <rect x="64" y="42" width="320" height="64" rx="14" fill="#FFFFFF" stroke="#1D4ED8" stroke-width="3" />
    <text x="88" y="83" font-family="Plus Jakarta Sans, sans-serif" font-size="26" font-weight="700" fill="#111318">Brave Clay Garden</text>
  </g>
</svg>`;

/**
 * Strips dangerous SVG scripting constructs server- or logic-side before rendering or persisting.
 */
export function stripUnsafeSvgMarkup(rawSvg: string): string {
  const trimmed = rawSvg.trim();
  const svgStart = trimmed.indexOf('<svg');
  const svgEnd = trimmed.lastIndexOf('</svg>');
  if (svgStart === -1 || svgEnd === -1 || svgEnd <= svgStart) {
    return '';
  }
  let slice = trimmed.slice(svgStart, svgEnd + '</svg>'.length);
  slice = slice
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/data:text\/html/gi, '');
  return slice;
}

/**
 * Extracts `<g>` layer metadata purely using deterministic tag parsing (works cleanly in Node & browser).
 */
export function inspectSvgMarkup(svgXml: string): {
  layers: SvgLayerInfo[];
  texts: SvgTextNodeInfo[];
} {
  const layers: SvgLayerInfo[] = [];
  const texts: SvgTextNodeInfo[] = [];

  const gRegex = /<g\b([^>]*)>([\s\S]*?)<\/g>/gi;
  let match: RegExpExecArray | null;
  let layerIndex = 0;
  let textIndex = 0;

  while ((match = gRegex.exec(svgXml)) !== null) {
    const attrs = match[1] ?? '';
    const inner = match[2] ?? '';

    const idMatch = attrs.match(/\bid\s*=\s*["']([^"']+)["']/i);
    const nameMatch = attrs.match(/\bdata-layer-name\s*=\s*["']([^"']+)["']/i);
    const hiddenByDisplay = /\bdisplay\s*=\s*["']none["']/i.test(attrs) || /display\s*:\s*none/i.test(attrs);
    const fillMatch = inner.match(/\bfill\s*=\s*["'](#[0-9a-fA-F]{3,8})["']/i);
    const strokeMatch = inner.match(/\bstroke\s*=\s*["'](#[0-9a-fA-F]{3,8})["']/i);
    const shapeMatches = inner.match(/<(rect|circle|ellipse|path|polygon|polyline|line|text)\b/gi);

    const id = idMatch?.[1] || `layer-${layerIndex + 1}`;
    const label =
      nameMatch?.[1] ||
      id
        .replace(/^layer[-_]?/i, '')
        .replace(/[-_]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase()) ||
      `Layer ${layerIndex + 1}`;

    layers.push({
      id,
      label,
      visible: !hiddenByDisplay,
      index: layerIndex,
      primaryFill: fillMatch?.[1] || '#3B82F6',
      primaryStroke: strokeMatch?.[1] || '#1E40AF',
      elementCount: shapeMatches?.length ?? 0,
    });

    const textRegex = /<text\b[^>]*>([\s\S]*?)<\/text>/gi;
    let textMatch: RegExpExecArray | null;
    while ((textMatch = textRegex.exec(inner)) !== null) {
      texts.push({
        index: textIndex,
        layerId: id,
        text: (textMatch[1] ?? '').replace(/<[^>]+>/g, '').trim(),
      });
      textIndex += 1;
    }

    layerIndex += 1;
  }

  return { layers, texts };
}

function getSvgParts(svgXml: string): { openTag: string; groups: string[]; rest: string } | null {
  const openMatch = svgXml.match(/<svg\b[^>]*>/i);
  const closeIdx = svgXml.lastIndexOf('</svg>');
  if (!openMatch || closeIdx === -1) return null;

  const openTag = openMatch[0];
  const bodyStart = (openMatch.index ?? 0) + openTag.length;
  const body = svgXml.slice(bodyStart, closeIdx);

  const groups: string[] = [];
  const gRegex = /<g\b[^>]*>[\s\S]*?<\/g>/gi;
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  let nonGroup = '';
  while ((m = gRegex.exec(body)) !== null) {
    nonGroup += body.slice(lastIndex, m.index);
    groups.push(m[0]);
    lastIndex = m.index + m[0].length;
  }
  nonGroup += body.slice(lastIndex);
  return { openTag, groups, rest: nonGroup.trim() };
}

export function toggleSvgLayerVisibility(svgXml: string, layerIndex: number): string {
  const parts = getSvgParts(svgXml);
  if (!parts || layerIndex < 0 || layerIndex >= parts.groups.length) return svgXml;

  const target = parts.groups[layerIndex];
  const openEnd = target.indexOf('>');
  if (openEnd === -1) return svgXml;

  let openTag = target.slice(0, openEnd);
  const restGroup = target.slice(openEnd);

  if (/\bdisplay\s*=\s*["']none["']/i.test(openTag)) {
    openTag = openTag.replace(/\s*\bdisplay\s*=\s*["']none["']/gi, '');
  } else {
    openTag = `${openTag} display="none"`;
  }

  parts.groups[layerIndex] = `${openTag}${restGroup}`;
  return `${parts.openTag}\n  ${parts.rest ? `${parts.rest}\n  ` : ''}${parts.groups.join('\n  ')}\n</svg>`;
}

export function moveSvgLayerOrder(
  svgXml: string,
  fromIndex: number,
  direction: 'up' | 'down'
): string {
  const parts = getSvgParts(svgXml);
  if (!parts) return svgXml;
  const toIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1;
  if (
    fromIndex < 0 ||
    fromIndex >= parts.groups.length ||
    toIndex < 0 ||
    toIndex >= parts.groups.length
  ) {
    return svgXml;
  }

  const next = [...parts.groups];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return `${parts.openTag}\n  ${parts.rest ? `${parts.rest}\n  ` : ''}${next.join('\n  ')}\n</svg>`;
}

export function updateSvgTextElement(svgXml: string, textIndex: number, newText: string): string {
  let current = 0;
  const escaped = newText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .slice(0, 80);

  return svgXml.replace(/(<text\b[^>]*>)([\s\S]*?)(<\/text>)/gi, (full, open, _old, close) => {
    const idx = current;
    current += 1;
    if (idx !== textIndex) return full;
    return `${open}${escaped}${close}`;
  });
}

export function updateSvgLayerFillColor(
  svgXml: string,
  layerIndex: number,
  newHexColor: string
): string {
  if (!/^#[0-9a-fA-F]{3,8}$/.test(newHexColor)) return svgXml;
  const parts = getSvgParts(svgXml);
  if (!parts || layerIndex < 0 || layerIndex >= parts.groups.length) return svgXml;

  let replacedFirst = false;
  parts.groups[layerIndex] = parts.groups[layerIndex].replace(
    /(\bfill\s*=\s*["'])(#[0-9a-fA-F]{3,8})(["'])/gi,
    (full, prefix, _oldHex, suffix) => {
      if (replacedFirst) return full;
      replacedFirst = true;
      return `${prefix}${newHexColor}${suffix}`;
    }
  );

  return `${parts.openTag}\n  ${parts.rest ? `${parts.rest}\n  ` : ''}${parts.groups.join('\n  ')}\n</svg>`;
}
