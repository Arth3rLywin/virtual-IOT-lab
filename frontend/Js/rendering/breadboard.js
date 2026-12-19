import { state, ui } from '../state.js';
import { BREADBOARD_LAYOUT, BREADBOARD_HOLES, getBreadboardHoleWorldPosition } from '../circuit/breadboard.js';

export function renderBreadboard(breadboardHost, hooks = {}) {
  breadboardHost.innerHTML = '';
  if (!state.hasBreadboard) return;

  const L = BREADBOARD_LAYOUT;
  const board = document.createElement('div');
  board.id = 'breadboard';
  board.className = 'breadboard';
  board.style.left = `${state.breadboardPos.x}px`;
  board.style.top = `${state.breadboardPos.y}px`;
  board.style.width = `${L.width}px`;
  board.style.height = `${L.height}px`;
  board.style.transform = `rotate(${state.breadboardRotation}deg)`;
  board.style.transformOrigin = 'center center';
  board.style.zIndex = '2';
  if (state.selectedId === 'breadboard' && !state.selectedPin) board.classList.add('selected');

  const holeCircles = BREADBOARD_HOLES.map(h =>
    `<circle class="bb-hole-mark" data-hole-id="${h.id}" cx="${h.x}" cy="${h.y}" r="2.5" fill="#64748b" stroke="#cbd5e1" stroke-width="0.7"/>`
  ).join('');

  board.innerHTML = `
    <svg width="${L.width}" height="${L.height}" viewBox="0 0 ${L.width} ${L.height}" xmlns="http://www.w3.org/2000/svg">
      <rect x="1" y="1" width="${L.width - 2}" height="${L.height - 2}" rx="9" fill="#f8fafc" stroke="#94a3b8"/>
      <rect x="12" y="12" width="${L.width - 24}" height="12" rx="3" fill="#fee2e2"/>
      <rect x="12" y="${L.height - 24}" width="${L.width - 24}" height="12" rx="3" fill="#dbeafe"/>
      <path d="M20 18 H${L.width - 20}" stroke="#ef4444" stroke-width="1.5"/>
      <path d="M20 ${L.height - 18} H${L.width - 20}" stroke="#2563eb" stroke-width="1.5"/>
      <rect x="12" y="104" width="${L.width - 24}" height="12" fill="#e2e8f0"/>
      ${holeCircles}
    </svg>
  `;

  const pinLayer = document.createElement('div');
  pinLayer.className = 'pin-terminal-layer bb-hole-layer';
  pinLayer.style.cssText = `position:absolute;left:0;top:0;width:${L.width}px;height:${L.height}px;pointer-events:none;`;

  BREADBOARD_HOLES.forEach(hole => {
    const terminal = document.createElement('button');
    terminal.type = 'button';
    terminal.className = 'pin-terminal bb-hole-terminal';
    terminal.dataset.componentId = 'breadboard';
    terminal.dataset.pinId = hole.id;
    terminal.title = `${hole.id} · node ${hole.nodeId}`;
    terminal.style.cssText = `position:absolute;left:${hole.x - 6}px;top:${hole.y - 6}px;width:12px;height:12px;border-radius:50%;border:2px solid transparent;background:transparent;padding:0;pointer-events:auto;cursor:crosshair;z-index:4;`;
    if (state.selectedPin && state.selectedPin.componentId === 'breadboard' && state.selectedPin.pinId === hole.id) {
      terminal.classList.add('selected');
    }
    terminal.addEventListener('pointerdown', event => {
      event.preventDefault();
      event.stopPropagation();
      const world = getBreadboardHoleWorldPosition(hole);
      if (state.activeTool === 'wire' && hooks.startWireDrawingAt) {
        if (!ui.pointerOperation || ui.pointerOperation.type !== 'drawing-wire') {
          hooks.startWireDrawingAt(world, { componentId: 'breadboard', pinId: hole.id });
        }
        return;
      }
      if (hooks.setSelection) hooks.setSelection('breadboard', { componentId: 'breadboard', pinId: hole.id });
    });
    pinLayer.appendChild(terminal);
  });

  board.appendChild(pinLayer);

  board.addEventListener('pointerdown', event => {
    if (state.activeTool === 'wire' || event.target.closest('.bb-hole-terminal')) return;
    event.preventDefault();
    event.stopPropagation();
    if (hooks.setSelection) hooks.setSelection('breadboard', null);
    ui.pointerOperation = {
      type: 'breadboard',
      startX: event.clientX, startY: event.clientY,
      originalX: state.breadboardPos.x, originalY: state.breadboardPos.y,
      moved: false
    };
  });

  breadboardHost.appendChild(board);
}