import { svgEl } from '../utilities/dom.js';
import { formatCellValue } from '../utilities/format.js';

/**
 * Create a responsive SVG stage canvas with explicit viewBox and accessibility semantics.
 * @param {{ width?: number, height?: number, ariaLabel?: string, className?: string }} [options]
 * @returns {SVGSVGElement}
 */
export function createSvgCanvas(options = {}) {
  const {
    width = 820,
    height = 380,
    ariaLabel = 'Algorithm visualization canvas',
    className = 'dsa-svg-stage'
  } = options;

  return svgEl('svg', {
    className,
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    'aria-label': ariaLabel,
    preserveAspectRatio: 'xMidYMid meet'
  });
}

/**
 * Ensure reusable directional arrow markers exist in SVG <defs>.
 * @param {SVGSVGElement} svg
 * @param {Array<{ id: string, color?: string }>} [specs]
 */
export function ensureArrowMarkers(svg, specs = [
  { id: 'dsa-arrow-idle', color: 'var(--border-strong)' },
  { id: 'dsa-arrow-active', color: 'var(--state-active-border)' },
  { id: 'dsa-arrow-compare', color: 'var(--state-compare-border)' },
  { id: 'dsa-arrow-mutate', color: 'var(--state-mutate-border)' },
  { id: 'dsa-arrow-done', color: 'var(--state-done-border)' },
  { id: 'dsa-arrow-muted', color: 'var(--state-muted-border)' }
]) {
  let defs = svg.querySelector('defs');
  if (!defs) {
    defs = svgEl('defs');
    svg.insertBefore(defs, svg.firstChild || null);
  }

  for (const spec of specs) {
    if (defs.querySelector(`#${spec.id}`)) continue;
    const marker = svgEl('marker', {
      id: spec.id,
      viewBox: '0 0 10 10',
      refX: '8.5',
      refY: '5',
      markerWidth: '6.5',
      markerHeight: '6.5',
      orient: 'auto-start-reverse'
    }, [
      svgEl('path', {
        d: 'M 0 1.2 L 9 5 L 0 8.8 z',
        fill: spec.color || 'currentColor'
      })
    ]);
    defs.appendChild(marker);
  }
}

/**
 * Compute clipped start/end points between two centers so arrows stop cleanly outside node boundaries.
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @param {number} [startPad=0]
 * @param {number} [endPad=0]
 */
export function computeClippedLine(x1, y1, x2, y2, startPad = 0, endPad = 0) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 1e-6) {
    return { x1, y1, x2, y2, length: 0, ux: 0, uy: 0 };
  }
  const ux = dx / dist;
  const uy = dy / dist;
  const safeStart = Math.min(startPad, dist * 0.45);
  const safeEnd = Math.min(endPad, dist * 0.45);
  return {
    x1: x1 + ux * safeStart,
    y1: y1 + uy * safeStart,
    x2: x2 - ux * safeEnd,
    y2: y2 - uy * safeEnd,
    length: Math.max(0, dist - safeStart - safeEnd),
    ux,
    uy
  };
}

/**
 * Create a circular SVG node group for trees, heaps, or graphs.
 * @param {object} params
 * @param {string} params.id
 * @param {number} params.x
 * @param {number} params.y
 * @param {number} [params.radius=24]
 * @param {unknown} params.label
 * @param {string} [params.sublabel]
 * @param {string} [params.state='idle']
 */
export function createNodeGroup(params) {
  const {
    id,
    x,
    y,
    radius = 24,
    label,
    sublabel = '',
    state = 'idle'
  } = params;

  const group = svgEl('g', {
    className: 'dsa-svg-node',
    transform: `translate(${x}, ${y})`,
    dataset: { nodeId: String(id), state },
    role: 'group',
    'aria-label': `Node ${formatCellValue(label)}${sublabel ? ` (${sublabel})` : ''}, state ${state}`
  }, [
    svgEl('circle', {
      className: 'dsa-svg-node-shape',
      cx: '0',
      cy: '0',
      r: String(radius)
    }),
    svgEl('text', {
      className: 'dsa-svg-label',
      x: '0',
      y: '0'
    }, formatCellValue(label)),
    sublabel
      ? svgEl('text', {
          className: 'dsa-svg-sublabel',
          x: '0',
          y: String(radius + 15)
        }, sublabel)
      : null
  ]);

  return group;
}

/**
 * Create an SVG edge (straight or curved) with optional weight label and directional arrowhead.
 * @param {object} params
 */
export function createEdgeGroup(params) {
  const {
    id = '',
    x1,
    y1,
    x2,
    y2,
    startPad = 24,
    endPad = 26,
    directed = false,
    curvedOffset = 0,
    label = '',
    state = 'idle'
  } = params;

  const clipped = computeClippedLine(x1, y1, x2, y2, startPad, endPad);
  const markerId = `dsa-arrow-${state === 'target' ? 'active' : state}`;

  let pathD;
  let labelX = (clipped.x1 + clipped.x2) / 2;
  let labelY = (clipped.y1 + clipped.y2) / 2;

  if (Math.abs(curvedOffset) > 0.5 && clipped.length > 0) {
    const nx = -clipped.uy;
    const ny = clipped.ux;
    const cx = labelX + nx * curvedOffset;
    const cy = labelY + ny * curvedOffset;
    pathD = `M ${clipped.x1.toFixed(1)} ${clipped.y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${clipped.x2.toFixed(1)} ${clipped.y2.toFixed(1)}`;
    labelX = 0.25 * clipped.x1 + 0.5 * cx + 0.25 * clipped.x2;
    labelY = 0.25 * clipped.y1 + 0.5 * cy + 0.25 * clipped.y2;
  } else {
    pathD = `M ${clipped.x1.toFixed(1)} ${clipped.y1.toFixed(1)} L ${clipped.x2.toFixed(1)} ${clipped.y2.toFixed(1)}`;
  }

  return svgEl('g', {
    className: 'dsa-svg-edge-group',
    dataset: { edgeId: String(id), state }
  }, [
    svgEl('path', {
      className: 'dsa-svg-edge',
      d: pathD,
      dataset: { state },
      'marker-end': directed ? `url(#${markerId})` : undefined
    }),
    label !== '' && label !== null && label !== undefined
      ? svgEl('g', { transform: `translate(${labelX.toFixed(1)}, ${labelY.toFixed(1)})` }, [
          svgEl('rect', {
            x: '-12',
            y: '-10',
            width: '24',
            height: '20',
            rx: '4',
            fill: 'var(--bg-surface)',
            stroke: 'var(--border-subtle)',
            'stroke-width': '1'
          }),
          svgEl('text', {
            className: 'dsa-svg-sublabel',
            x: '0',
            y: '3.5'
          }, String(label))
        ])
      : null
  ]);
}

/**
 * Create a memory-cell SVG primitive ([ data | next ]) with optional address label for linked lists.
 * @param {object} params
 */
export function createMemoryCell(params) {
  const {
    id,
    x,
    y,
    width = 96,
    height = 44,
    value,
    nextLabel = '•',
    address = '',
    state = 'idle'
  } = params;

  const dataWidth = Math.round(width * 0.62);
  const nextWidth = width - dataWidth;

  return svgEl('g', {
    className: 'dsa-svg-node',
    transform: `translate(${x}, ${y})`,
    dataset: { nodeId: String(id), state },
    role: 'group',
    'aria-label': `Memory node ${formatCellValue(value)}${address ? ` at ${address}` : ''}, next ${nextLabel}, state ${state}`
  }, [
    svgEl('rect', {
      className: 'dsa-svg-node-shape',
      x: '0',
      y: '0',
      width: String(width),
      height: String(height),
      rx: '6'
    }),
    svgEl('line', {
      x1: String(dataWidth),
      y1: '0',
      x2: String(dataWidth),
      y2: String(height),
      stroke: 'var(--border-strong)',
      'stroke-width': '1.25'
    }),
    svgEl('text', {
      className: 'dsa-svg-label',
      x: String(dataWidth / 2),
      y: String(height / 2)
    }, formatCellValue(value)),
    svgEl('text', {
      className: 'dsa-svg-sublabel',
      x: String(dataWidth + nextWidth / 2),
      y: String(height / 2 + 3.5)
    }, nextLabel),
    address
      ? svgEl('text', {
          className: 'dsa-svg-sublabel',
          x: String(width / 2),
          y: String(height + 14)
        }, address)
      : null
  ]);
}

/**
 * Create a crisp SVG pointer indicator badge + arrow pointing toward (x, y).
 * @param {{ x: number, y: number, label: string, direction?: 'down' | 'up', tone?: string }} params
 */
export function createPointerTag(params) {
  const { x, y, label, direction = 'down', tone = 'active' } = params;
  const dy = direction === 'down' ? -24 : 24;
  const tipY = direction === 'down' ? -4 : 4;
  const pillY = direction === 'down' ? -44 : 24;
  const fillMap = {
    active: 'var(--state-active-badge)',
    compare: 'var(--state-compare-badge)',
    mutate: 'var(--state-mutate-badge)',
    target: 'var(--state-target-badge)',
    done: 'var(--state-done-badge)'
  };
  const badgeColor = fillMap[tone] || fillMap.active;
  const boxWidth = Math.max(36, label.length * 8 + 14);

  return svgEl('g', {
    className: 'dsa-svg-pointer',
    transform: `translate(${x}, ${y})`
  }, [
    svgEl('rect', {
      x: String(-boxWidth / 2),
      y: String(pillY),
      width: String(boxWidth),
      height: '20',
      rx: '4',
      fill: badgeColor
    }),
    svgEl('text', {
      x: '0',
      y: String(pillY + 10),
      fill: '#ffffff',
      'font-family': 'var(--font-mono)',
      'font-size': '11',
      'font-weight': '650',
      'text-anchor': 'middle',
      'dominant-baseline': 'central'
    }, label),
    svgEl('line', {
      x1: '0',
      y1: String(dy),
      x2: '0',
      y2: String(tipY),
      stroke: badgeColor,
      'stroke-width': '2'
    })
  ]);
}
