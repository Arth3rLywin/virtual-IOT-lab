import { state, getComponent, getDef, hasPins } from '../state.js';

export const BREADBOARD_LAYOUT = {
  id: 'breadboard',
  width: 450,
  height: 220,
  holeOriginX: 28,
  holeSpacing: 13,
  columns: 30,
  strips: [
    { id: 'top', startY: 43, rows: 5 },
    { id: 'bottom', startY: 125, rows: 5 }
  ]
};

export const SNAP_DISTANCE = 14;

export function getBreadboardHoles() {
  const L = BREADBOARD_LAYOUT;
  const holes = [];
  L.strips.forEach(strip => {
    for (let r = 0; r < strip.rows; r++) {
      for (let c = 0; c < L.columns; c++) {
        holes.push({
          id: `bb-${strip.id}-r${r}-c${c}`,
          x: L.holeOriginX + c * L.holeSpacing,
          y: strip.startY + r * L.holeSpacing,
          nodeId: `bb-${strip.id}-c${c}`,
          strip: strip.id,
          row: r,
          column: c
        });
      }
    }
  });
  return holes;
}

export const BREADBOARD_HOLES = getBreadboardHoles();
export const BREADBOARD_HOLE_BY_ID = Object.fromEntries(BREADBOARD_HOLES.map(h => [h.id, h]));

export function getBreadboardHoleWorldPosition(hole) {
  const L = BREADBOARD_LAYOUT;
  const cx = L.width / 2;
  const cy = L.height / 2;
  const lx = hole.x - cx;
  const ly = hole.y - cy;
  const rad = ((state.breadboardRotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: state.breadboardPos.x + cx + lx * cos - ly * sin,
    y: state.breadboardPos.y + cy + lx * sin + ly * cos
  };
}

export function getPinWorldPosition(component, pin) {
  const def = getDef(component.type);
  if (!def) return { x: component.x, y: component.y };
  const cx = def.width / 2;
  const cy = def.height / 2;
  const lx = pin.x - cx;
  const ly = pin.y - cy;
  const rad = ((component.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    x: component.x + cx + lx * cos - ly * sin,
    y: component.y + cy + lx * sin + ly * cos
  };
}

export function findNearestPin(point, maxDist = SNAP_DISTANCE) {
  let best = null;
  let bestDist = maxDist;

  state.components.forEach(component => {
    if (!hasPins(component)) return;
    const def = getDef(component.type);
    if (!def || !def.pins) return;
    def.pins.forEach(pin => {
      const world = getPinWorldPosition(component, pin);
      const dist = Math.hypot(point.x - world.x, point.y - world.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = { componentId: component.id, pinId: pin.id, x: world.x, y: world.y, pin };
      }
    });
  });

  if (state.hasBreadboard) {
    BREADBOARD_HOLES.forEach(hole => {
      const world = getBreadboardHoleWorldPosition(hole);
      const dist = Math.hypot(point.x - world.x, point.y - world.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = { componentId: 'breadboard', pinId: hole.id, x: world.x, y: world.y, hole };
      }
    });
  }

  return best;
}

export function resolveAttachmentWorldPosition(attach) {
  if (!attach) return null;
  if (attach.componentId === 'breadboard') {
    const hole = BREADBOARD_HOLE_BY_ID[attach.pinId];
    if (!hole || !state.hasBreadboard) return null;
    return getBreadboardHoleWorldPosition(hole);
  }
  const component = getComponent(attach.componentId);
  if (!component || !hasPins(component)) return null;
  const def = getDef(component.type);
  const pin = def && def.pins.find(p => p.id === attach.pinId);
  if (!pin) return null;
  return getPinWorldPosition(component, pin);
}
