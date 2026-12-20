
import {
  state,
  ui,
  createId,
  getComponent,
  getDef,
  hasPins,
  resolveColor
} from '../state.js';

import {
  BREADBOARD_LAYOUT,
  findNearestPin,
  getPinWorldPosition
} from '../circuit/breadboard.js';

import {
  updateAttachedWires,
  wirePathD
} from '../circuit/wires.js';

import {
  tryPlaceComponentOnBreadboard,
  syncBreadboardPlacements,
  removeComponentPlacement
} from '../circuit/placement.js';

import {
  dom,
  getWorkspacePoint
} from '../rendering/canvas.js';

import {
  finishWireDrawing,
  setActiveTool
} from './tools.js';


//  PLACEMENT HELPERS 

function isPointOnBreadboard(point) {
  if (!state.hasBreadboard) return false;

  const L = BREADBOARD_LAYOUT;
  const cx = L.width / 2;
  const cy = L.height / 2;

  const dx = point.x - (state.breadboardPos.x + cx);
  const dy = point.y - (state.breadboardPos.y + cy);

  const rad = -(state.breadboardRotation || 0) * Math.PI / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const localX = cx + dx * cos - dy * sin;
  const localY = cy + dx * sin + dy * cos;

  return (
    localX >= 0 &&
    localX <= L.width &&
    localY >= 0 &&
    localY <= L.height
  );
}

function getTerminalMidpoint(component) {
  const def = getDef(component.type);

  if (!def || !def.pins || def.pins.length !== 2) {
    return null;
  }

  const pinA = getPinWorldPosition(component, def.pins[0]);
  const pinB = getPinWorldPosition(component, def.pins[1]);

  return {
    x: (pinA.x + pinB.x) / 2,
    y: (pinA.y + pinB.y) / 2
  };
}

function trySnapComponent(component) {
  if (!component || !state.hasBreadboard) {
    console.log('[Snap] No component or breadboard');
    return false;
  }

  const def = getDef(component.type);
  const midpoint = getTerminalMidpoint(component);

  console.log('[Snap] Attempt:', {
    type: component.type,
    width: def?.width,
    height: def?.height,
    pins: def?.pins,
    midpoint,
    onBreadboard: midpoint ? isPointOnBreadboard(midpoint) : false,
    existingInsertions: state.insertions
  });

  if (!midpoint || !isPointOnBreadboard(midpoint)) {
    console.log('[Snap] Failed: midpoint outside breadboard');
    return false;
  }

  const placed = tryPlaceComponentOnBreadboard(component, midpoint);

  console.log('[Snap] Placement result:', placed, {
    position: { x: component.x, y: component.y },
    rotation: component.rotation,
    insertions: state.insertions
  });

  if (placed) {
    updateAttachedWires(component.id);
  }

  return placed;
}


//  ADD COMPONENT 

export function addComponent(type, options = {}, hooks = {}) {
  if (type === 'breadboard') {
    if (state.hasBreadboard) return;

    state.hasBreadboard = true;
    state.breadboardPos = {
      x: options.x ?? 100,
      y: options.y ?? 100
    };
    state.breadboardRotation = 0;
    state.selectedId = 'breadboard';
    state.selectedPin = null;

  } else {
    const def = getDef(type);

    const component = {
      id: createId(),
      type,
      name: options.name || (def && def.name) || type,
      color: resolveColor(options.color),
      x: options.x ?? 180,
      y: options.y ?? 180,
      rotation: 0
    };

    if (type === 'resistor' || (def && def.category === 'passive')) {
      const parsedR = Number(
        options.resistance ?? (def && def.defaultResistance) ?? 220
      );

      component.resistance =
        Number.isFinite(parsedR) && parsedR > 0 ? parsedR : 220;
    }

    state.components.push(component);

    // Attempt physical placement when dropped over the breadboard.
    trySnapComponent(component);

    state.selectedId = component.id;
    state.selectedPin = null;
  }

  if (hooks.pushHistory) hooks.pushHistory();
  if (hooks.renderAll) hooks.renderAll();
  if (hooks.updateProperties) hooks.updateProperties();
}


//  LIBRARY DRAG AND DROP 

export function setupLibraryDrag(hooks = {}) {
  document.querySelectorAll('.component-card').forEach(card => {
    if (card.dataset.type === 'wire') {
      card.addEventListener('click', () => {
        setActiveTool(state.activeTool === 'wire' ? null : 'wire');
      });
      return;
    }

    card.addEventListener('dragstart', event => {
      event.dataTransfer.setData(
        'application/json',
        JSON.stringify({
          type: card.dataset.type,
          name: card.dataset.name,
          color: card.dataset.color,
          resistance: card.dataset.resistance
        })
      );
    });
  });

  dom.canvasContainer.addEventListener('dragover', event => {
    event.preventDefault();
  });

  dom.canvasContainer.addEventListener('drop', event => {
    event.preventDefault();

    let data;

    try {
      data = JSON.parse(
        event.dataTransfer.getData('application/json')
      );
    } catch {
      return;
    }

    if (!data || !data.type) return;

    const point = getWorkspacePoint(event);
    const def = getDef(data.type);

    if (data.type === 'breadboard') {
      addComponent(
        'breadboard',
        {
          x: point.x - BREADBOARD_LAYOUT.width / 2,
          y: point.y - BREADBOARD_LAYOUT.height / 2
        },
        hooks
      );
    } else {
      addComponent(
        data.type,
        {
          name: data.name,
          color: data.color,
          resistance: data.resistance,
          x: point.x - (def ? def.width / 2 : 20),
          y: point.y - (def ? def.height / 2 : 30)
        },
        hooks
      );
    }
  });
}


//  POINTER HANDLERS 

export function bindPointerHandlers(hooks = {}) {
  document.addEventListener('pointermove', event => {
    const op = ui.pointerOperation;
    if (!op) return;

    // Wire drawing preview.
    if (op.type === 'drawing-wire' && ui.wirePreview) {
      const near = findNearestPin(getWorkspacePoint(event));

      const target = near
        ? { x: near.x, y: near.y }
        : getWorkspacePoint(event);

      ui.wirePreview.setAttribute(
        'd',
        wirePathD(
          op.start.x,
          op.start.y,
          target.x,
          target.y
        )
      );

      op.moved = true;
      return;
    }

    // Existing wire endpoint dragging.
    if (op.type === 'wire-endpoint') {
      const wire = state.wires.find(w => w.id === op.wireId);
      if (!wire) return;

      const near = findNearestPin(getWorkspacePoint(event));

      const target = near
        ? { x: near.x, y: near.y }
        : getWorkspacePoint(event);

      if (op.endpoint === 'start') {
        wire.x1 = target.x;
        wire.y1 = target.y;
        wire.startAttach = near
          ? { componentId: near.componentId, pinId: near.pinId }
          : null;
      } else {
        wire.x2 = target.x;
        wire.y2 = target.y;
        wire.endAttach = near
          ? { componentId: near.componentId, pinId: near.pinId }
          : null;
      }

      op.moved = true;

      if (hooks.renderWires) hooks.renderWires();
      return;
    }

    const dx = (event.clientX - op.startX) / state.zoom;
    const dy = (event.clientY - op.startY) / state.zoom;

    // Component dragging.
    if (op.type === 'component') {
      const comp = getComponent(op.id);
      if (!comp) return;

      // Disconnect old breadboard placement on first movement.
      if (!op.detachedPlacement) {
        removeComponentPlacement(comp.id);
        op.detachedPlacement = true;
      }

      comp.x = op.originalX + dx;
      comp.y = op.originalY + dy;

      const el = document.querySelector(`[data-id="${comp.id}"]`);

      if (el) {
        el.style.left = `${comp.x}px`;
        el.style.top = `${comp.y}px`;
      }

      if (hasPins(comp)) {
        updateAttachedWires(comp.id);

        if (hooks.renderWires) hooks.renderWires();
      }

      op.moved = true;
    }

    // Breadboard dragging.
    else if (op.type === 'breadboard') {
      state.breadboardPos.x = op.originalX + dx;
      state.breadboardPos.y = op.originalY + dy;

      const board = document.querySelector('#breadboard');

      if (board) {
        board.style.left = `${state.breadboardPos.x}px`;
        board.style.top = `${state.breadboardPos.y}px`;
      }

      // Keep inserted components attached to their holes.
      const insertedComponentIds = [
        ...new Set(
          (state.insertions || []).map(item => item.componentId)
        )
      ];

      syncBreadboardPlacements();

      // Update their visual positions and attached wires.
      insertedComponentIds.forEach(id => {
        const comp = getComponent(id);
        if (!comp) return;

        const el = document.querySelector(`[data-id="${id}"]`);

        if (el) {
          el.style.left = `${comp.x}px`;
          el.style.top = `${comp.y}px`;
          el.style.transform = `rotate(${comp.rotation || 0}deg)`;
        }

        updateAttachedWires(id);
      });

      updateAttachedWires('breadboard');

      if (hooks.renderWires) hooks.renderWires();

      op.moved = true;
    }
  });


  //  POINTER UP 

  document.addEventListener('pointerup', event => {
    const op = ui.pointerOperation;
    if (!op) return;

    if (op.type === 'drawing-wire') {
      finishWireDrawing(event, hooks);
      ui.pointerOperation = null;
      return;
    }

    // Attempt a new breadboard placement after component dragging.
    if (op.type === 'component' && op.moved) {
      const comp = getComponent(op.id);

      if (comp) {
        trySnapComponent(comp);
      }
    }

    ui.pointerOperation = null;

    if (op.moved && hooks.pushHistory) {
      hooks.pushHistory();
    }

    if (hooks.renderAll) hooks.renderAll();
    if (hooks.updateProperties) hooks.updateProperties();
  });


  //  POINTER CANCEL 

  document.addEventListener('pointercancel', () => {
    if (ui.wirePreview) {
      ui.wirePreview.remove();
      ui.wirePreview = null;
    }

    ui.pointerOperation = null;

    if (hooks.renderAll) hooks.renderAll();
  });
}
