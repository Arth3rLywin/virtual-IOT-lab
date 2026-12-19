import { state } from '../state.js';
import { WIRE_COLORS } from '../component-definitions.js';
import { resolveAttachmentWorldPosition } from './breadboard.js';

export function updateAttachedWires(componentId) {
  state.wires.forEach(wire => {
    if (wire.startAttach && wire.startAttach.componentId === componentId) {
      const pos = resolveAttachmentWorldPosition(wire.startAttach);
      if (pos) { wire.x1 = pos.x; wire.y1 = pos.y; }
    }
    if (wire.endAttach && wire.endAttach.componentId === componentId) {
      const pos = resolveAttachmentWorldPosition(wire.endAttach);
      if (pos) { wire.x2 = pos.x; wire.y2 = pos.y; }
    }
  });
}

export function wirePathD(x1, y1, x2, y2, seed) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  let bulge = Math.min(48, Math.max(8, len * 0.18));
  if (len < 24) bulge = len * 0.08;
  let sign = 1;
  if (seed != null) {
    let h = 0;
    const s = String(seed);
    for (let i = 0; i < s.length; i++) h = (h + s.charCodeAt(i) * (i + 1)) % 97;
    sign = h % 2 === 0 ? 1 : -1;
  } else if (dx + dy < 0) sign = -1;
  const cx = (x1 + x2) / 2 + px * bulge * sign;
  const cy = (y1 + y2) / 2 + py * bulge * sign;
  return `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
}

export function applyWireStroke(el, color, selected) {
  el.setAttribute('fill', 'none');
  el.setAttribute('stroke', selected ? '#2563eb' : (color || '#ef4444'));
  el.setAttribute('stroke-width', selected ? '6' : '5');
  el.setAttribute('stroke-linecap', 'round');
  el.setAttribute('stroke-linejoin', 'round');
}

export function createWire(start, end, startAttach = null, endAttach = null, hooks = {}) {
  const wire = {
    id: `wire-${state.nextId++}`,
    x1: start.x, y1: start.y, x2: end.x, y2: end.y,
    color: WIRE_COLORS[state.wires.length % WIRE_COLORS.length],
    startAttach: startAttach || null,
    endAttach: endAttach || null
  };
  state.wires.push(wire);
  state.selectedId = wire.id;
  state.selectedPin = null;
  if (hooks.pushHistory) hooks.pushHistory();
  if (hooks.renderAll) hooks.renderAll();
  if (hooks.updateProperties) hooks.updateProperties();
}