import { state, ui, clamp } from '../state.js';
import { wirePathD, applyWireStroke } from '../circuit/wires.js';
import { renderBreadboard } from './breadboard.js';
import { renderComponents } from './components.js';

export const dom = {
  canvasContainer: document.querySelector('#canvas-container'),
  canvas: document.querySelector('#canvas'),
  breadboardHost: document.querySelector('#breadboard-host'),
  componentsLayer: document.querySelector('#components-layer'),
  propertiesContent: document.querySelector('#properties-content'),
  wiresLayer: document.querySelector('#wires-layer')
};

if (dom.wiresLayer && dom.wiresLayer.tagName.toLowerCase() !== 'svg') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.id = 'wires-layer';
  svg.classList.add('wires-layer');
  dom.wiresLayer.replaceWith(svg);
  dom.wiresLayer = svg;
}

Object.assign(dom.wiresLayer.style, {
  position: 'absolute', inset: '0', width: '100%', height: '100%',
  overflow: 'visible', pointerEvents: 'none', zIndex: '8'
});

export function getWorkspacePoint(event) {
  const rect = dom.canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / state.zoom,
    y: (event.clientY - rect.top) / state.zoom
  };
}

export function createWireHandle(wire, endpoint) {
  const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  const isStart = endpoint === 'start';
  circle.setAttribute('cx', isStart ? wire.x1 : wire.x2);
  circle.setAttribute('cy', isStart ? wire.y1 : wire.y2);
  circle.setAttribute('r', '7');
  circle.setAttribute('fill', '#2563eb');
  circle.setAttribute('stroke', '#ffffff');
  circle.setAttribute('stroke-width', '2');
  circle.style.pointerEvents = 'all';
  circle.style.cursor = 'grab';
  circle.addEventListener('pointerdown', event => {
    event.preventDefault();
    event.stopPropagation();
    ui.pointerOperation = { type: 'wire-endpoint', wireId: wire.id, endpoint, moved: false };
  });
  dom.wiresLayer.appendChild(circle);
}

export function renderWires(hooks = {}) {
  dom.wiresLayer.innerHTML = '';
  state.wires.forEach(wire => {
    const selected = state.selectedId === wire.id;
    const d = wirePathD(wire.x1, wire.y1, wire.x2, wire.y2, wire.id);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    line.setAttribute('d', d);
    applyWireStroke(line, wire.color, selected);
    line.style.pointerEvents = 'stroke';
    line.style.cursor = 'pointer';
    line.addEventListener('pointerdown', event => {
      if (state.activeTool === 'wire') return;
      event.stopPropagation();
      if (hooks.setSelection) hooks.setSelection(wire.id, null);
    });
    dom.wiresLayer.appendChild(line);
    if (selected) {
      createWireHandle(wire, 'start');
      createWireHandle(wire, 'end');
    }
  });
}

export function renderAll(hooks = {}) {
  renderBreadboard(dom.breadboardHost, hooks);
  renderComponents(dom.componentsLayer, hooks);
  renderWires(hooks);
  if (hooks.updateSelectionActions) hooks.updateSelectionActions();
}

export function updateZoom() {
  dom.canvas.style.transform = `scale(${state.zoom})`;
  const label = document.querySelector('#zoom-level');
  if (label) label.textContent = `${Math.round(state.zoom * 100)}%`;
}

export function zoomIn() { state.zoom = clamp(state.zoom + 0.1, 0.3, 2); updateZoom(); }
export function zoomOut() { state.zoom = clamp(state.zoom - 0.1, 0.3, 2); updateZoom(); }
export function resetZoom() { state.zoom = 1; updateZoom(); }