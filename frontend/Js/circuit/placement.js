
import { state, getDef, setInsertion, removeInsertionsForComponent } from '../state.js';

import {
  BREADBOARD_HOLES,
  BREADBOARD_HOLE_BY_ID,
  getBreadboardHoleWorldPosition
} from './breadboard.js';

// Only support these two components in the first version.
const SUPPORTED_COMPONENTS = new Set(['led', 'resistor']);

function getPlacementPins(component) {
  if (!SUPPORTED_COMPONENTS.has(component.type)) return null;

  const def = getDef(component.type);
  if (!def || !Array.isArray(def.pins) || def.pins.length !== 2) {
    return null;
  }

  return def.pins;
}

function calculateComponentPose(component, pinA, pinB, holeA, holeB) {
  const def = getDef(component.type);

  const worldA = getBreadboardHoleWorldPosition(holeA);
  const worldB = getBreadboardHoleWorldPosition(holeB);

  // Direction between the component's local terminals.
  const localAngle = Math.atan2(
    pinB.y - pinA.y,
    pinB.x - pinA.x
  );

  // Direction between the selected breadboard holes.
  const worldAngle = Math.atan2(
    worldB.y - worldA.y,
    worldB.x - worldA.x
  );

  const rotation = (worldAngle - localAngle) * 180 / Math.PI;
  const rad = rotation * Math.PI / 180;

  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const cx = def.width / 2;
  const cy = def.height / 2;

  // Calculate top-left position so pin A lands exactly in hole A.
  const localX = pinA.x - cx;
  const localY = pinA.y - cy;

  const rotatedX = localX * cos - localY * sin;
  const rotatedY = localX * sin + localY * cos;

  return {
    x: worldA.x - cx - rotatedX,
    y: worldA.y - cy - rotatedY,
    rotation: ((rotation % 360) + 360) % 360
  };
}

export function tryPlaceComponentOnBreadboard(component, targetPoint) {
  if (!state.hasBreadboard || !component || !targetPoint) {
    return false;
  }

  const pins = getPlacementPins(component);
  if (!pins) return false;

  const [pinA, pinB] = pins;

  const pinDistance = Math.hypot(
    pinB.x - pinA.x,
    pinB.y - pinA.y
  );

  const spacing = 13;
  const requiredColumns = Math.round(pinDistance / spacing);

  // The component terminals must match the breadboard hole spacing.
  if (
    requiredColumns < 1 ||
    Math.abs(pinDistance - requiredColumns * spacing) > 0.5
  ) {
    return false;
  }

  // Do not use holes already occupied by other components.
  const occupied = new Set(
    (state.insertions || [])
      .filter(item => item.componentId !== component.id)
      .map(item => item.holeId)
  );

  let bestPlacement = null;
  let bestDistance = Infinity;

  for (const holeA of BREADBOARD_HOLES) {
    if (occupied.has(holeA.id)) continue;

    for (const holeB of BREADBOARD_HOLES) {
      if (occupied.has(holeB.id)) continue;

      // Keep both terminals in the same five-hole connected row.
      if (
        holeA.strip !== holeB.strip ||
        holeA.row !== holeB.row
      ) {
        continue;
      }

      if (
        Math.abs(holeB.column - holeA.column) !== requiredColumns
      ) {
        continue;
      }

      const pose = calculateComponentPose(
        component,
        pinA,
        pinB,
        holeA,
        holeB
      );

      const worldA = getBreadboardHoleWorldPosition(holeA);
      const worldB = getBreadboardHoleWorldPosition(holeB);

      const midpoint = {
        x: (worldA.x + worldB.x) / 2,
        y: (worldA.y + worldB.y) / 2
      };

      const distance = Math.hypot(
        midpoint.x - targetPoint.x,
        midpoint.y - targetPoint.y
      );

      if (distance < bestDistance) {
        bestDistance = distance;
        bestPlacement = { holeA, holeB, pose };
      }
    }
  }

  if (!bestPlacement) return false;

  // Save physical terminal-to-hole connections.
  setInsertion(component.id, pinA.id, bestPlacement.holeA.id);
  setInsertion(component.id, pinB.id, bestPlacement.holeB.id);

  // Position the component so both terminals align with their holes.
  component.x = bestPlacement.pose.x;
  component.y = bestPlacement.pose.y;
  component.rotation = bestPlacement.pose.rotation;

  return true;
}

export function syncBreadboardPlacements() {
  if (!state.hasBreadboard) return;

  for (const component of state.components) {
    const pins = getPlacementPins(component);
    if (!pins) continue;

    const [pinA, pinB] = pins;

    const insertionA = (state.insertions || []).find(
      item => item.componentId === component.id && item.pinId === pinA.id
    );

    const insertionB = (state.insertions || []).find(
      item => item.componentId === component.id && item.pinId === pinB.id
    );

    if (!insertionA || !insertionB) continue;

    const holeA = BREADBOARD_HOLE_BY_ID[insertionA.holeId];
    const holeB = BREADBOARD_HOLE_BY_ID[insertionB.holeId];

    if (!holeA || !holeB) continue;

    const pose = calculateComponentPose(
      component,
      pinA,
      pinB,
      holeA,
      holeB
    );

    component.x = pose.x;
    component.y = pose.y;
    component.rotation = pose.rotation;
  }
}

export function removeComponentPlacement(componentId) {
  removeInsertionsForComponent(componentId);
}
