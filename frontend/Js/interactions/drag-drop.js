import { state, ui, createId, getComponent, getDef, hasPins, resolveColor } from '../state.js';
import { BREADBOARD_LAYOUT, findNearestPin } from '../circuit/breadboard.js';
import { updateAttachedWires, wirePathD } from '../circuit/wires.js';
import { dom, getWorkspacePoint } from '../rendering/canvas.js';
import { finishWireDrawing, setActiveTool } from './tools.js';

export function addComponent(type, options = {}, hooks = {}) {
  if (type === 'breadboard') {
    if (state.hasBreadboard) return;
    state.hasBreadboard = true;
    state.breadboardPos = { x: options.x ?? 100, y: options.y ?? 100 };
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
      const parsedR = Number(options.resistance ?? (def && def.defaultResistance) ?? 220);
      component.resistance = Number.isFinite(parsedR) && parsedR > 0 ? parsedR : 220;
    }
    state.components.push(component);
    state.selectedId = component.id;
    state.selectedPin = null;
  }
  if (hooks.pushHistory) hooks.pushHistory();
  if (hooks.renderAll) hooks.renderAll();
  if (hooks.updateProperties) hooks.updateProperties();
}

export function setupLibraryDrag(hooks = {}) {
  document.querySelectorAll('.component-card').forEach(card => {
    if (card.dataset.type === 'wire') {
      card.addEventListener('click', () => setActiveTool(state.activeTool === 'wire' ? null : 'wire'));
      return;
    }
    card.addEventListener('dragstart', event => {
      event.dataTransfer.setData('application/json', JSON.stringify({
        type: card.dataset.type,
        name: card.dataset.name,
        color: card.dataset.color,
        resistance: card.dataset.resistance
      }));
    });
  });

  dom.canvasContainer.addEventListener('dragover', event => event.preventDefault());
  dom.canvasContainer.addEventListener('drop', event => {
    event.preventDefault();
    let data;
    try { data = JSON.parse(event.dataTransfer.getData('application/json')); } catch { return; }
    if (!data || !data.type) return;
    const point = getWorkspacePoint(event);
    const def = getDef(data.type);
    if (data.type === 'breadboard') {
      addComponent('breadboard', { x: point.x - BREADBOARD_LAYOUT.width / 2, y: point.y - BREADBOARD_LAYOUT.height / 2 }, hooks);
    } else {
      addComponent(data.type, {
        name: data.name, color: data.color, resistance: data.resistance,
        x: point.x - (def ? def.width / 2 : 20),
        y: point.y - (def ? def.height / 2 : 30)
      }, hooks);
    }
  });
}

export function bindPointerHandlers(hooks = {}) {
  document.addEventListener('pointermove', event => {
    const op = ui.pointerOperation;
    if (!op) return;

    if (op.type === 'drawing-wire' && ui.wirePreview) {
      const near = findNearestPin(getWorkspacePoint(event));
      const target = near ? { x: near.x, y: near.y } : getWorkspacePoint(event);
      ui.wirePreview.setAttribute('d', wirePathD(op.start.x, op.start.y, target.x, target.y));
      op.moved = true;
      return;
    }

    if (op.type === 'wire-endpoint') {
      const wire = state.wires.find(w => w.id === op.wireId);
      if (!wire) return;
      const near = findNearestPin(getWorkspacePoint(event));
      const target = near ? { x: near.x, y: near.y } : getWorkspacePoint(event);
      if (op.endpoint === 'start') {
        wire.x1 = target.x; wire.y1 = target.y;
        wire.startAttach = near ? { componentId: near.componentId, pinId: near.pinId } : null;
      } else {
        wire.x2 = target.x; wire.y2 = target.y;
        wire.endAttach = near ? { componentId: near.componentId, pinId: near.pinId } : null;
      }
      op.moved = true;
      if (hooks.renderWires) hooks.renderWires();
      return;
    }

    const dx = (event.clientX - op.startX) / state.zoom;
    const dy = (event.clientY - op.startY) / state.zoom;

    if (op.type === 'component') {
      const comp = getComponent(op.id);
      if (!comp) return;
      comp.x = op.originalX + dx;
      comp.y = op.originalY + dy;
      const el = document.querySelector(`[data-id="${comp.id}"]`);
      if (el) { el.style.left = `${comp.x}px`; el.style.top = `${comp.y}px`; }
      if (hasPins(comp)) { updateAttachedWires(comp.id); if (hooks.renderWires) hooks.renderWires(); }
      op.moved = true;
    } else if (op.type === 'breadboard') {
      state.breadboardPos.x = op.originalX + dx;
      state.breadboardPos.y = op.originalY + dy;
      const board = document.querySelector('#breadboard');
      if (board) { board.style.left = `${state.breadboardPos.x}px`; board.style.top = `${state.breadboardPos.y}px`; }
      updateAttachedWires('breadboard');
      if (hooks.renderWires) hooks.renderWires();
      op.moved = true;
    }
  });

  document.addEventListener('pointerup', event => {
    const op = ui.pointerOperation;
    if (!op) return;
    if (op.type === 'drawing-wire') {
      finishWireDrawing(event, hooks);
      ui.pointerOperation = null;
      return;
    }
    ui.pointerOperation = null;
    if (op.moved && hooks.pushHistory) hooks.pushHistory();
    if (hooks.renderAll) hooks.renderAll();
    if (hooks.updateProperties) hooks.updateProperties();
  });

  document.addEventListener('pointercancel', () => {
    if (ui.wirePreview) { ui.wirePreview.remove(); ui.wirePreview = null; }
    ui.pointerOperation = null;
    if (hooks.renderAll) hooks.renderAll();
  });
}

