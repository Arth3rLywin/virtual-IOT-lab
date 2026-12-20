
import { state, ui, getComponent, getDef, getInsertion, setInsertion } from '../state.js';
import {
  BREADBOARD_LAYOUT,
  BREADBOARD_HOLES,
  getBreadboardHoleWorldPosition
} from '../circuit/breadboard.js';

export function renderBreadboard(breadboardHost, hooks = {}) {
  breadboardHost.innerHTML = '';
  if (!state.hasBreadboard) return;

  const L = BREADBOARD_LAYOUT;

  const insertionsByHole = new Map();

  (state.insertions || []).forEach(insertion => {
    if (!insertionsByHole.has(insertion.holeId)) {
      insertionsByHole.set(insertion.holeId, insertion);
    }
  });

  // Find the electrical group of the currently selected hole.
  const selectedHole =
    state.selectedPin?.componentId === 'breadboard'
      ? BREADBOARD_HOLES.find(
          hole => hole.id === state.selectedPin.pinId
        )
      : null;

  const selectedNodeId = selectedHole?.nodeId ?? null;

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

  if (state.selectedId === 'breadboard' && !state.selectedPin) {
    board.classList.add('selected');
  }

  // Visual connection guides: five holes in each numbered column
  // belong to the same electrical node.
  const connectionGuides = L.strips.map(strip =>
    Array.from({ length: L.columns }, (_, column) => {
      const x = L.holeOriginX + column * L.holeSpacing;
      const centerY = strip.startY + (strip.rows - 1) * L.holeSpacing / 2;

      return `
        <line
          class="bb-connection-guide"
          x1="${x}" y1="${strip.startY + 2}"
          x2="${x}" y2="${strip.startY + (strip.rows - 1) * L.holeSpacing - 2}"
        />
      `;
    }).join('')
  ).join('');

  // Column numbers.
  const columnLabels = Array.from(
    { length: L.columns },
    (_, column) => {
      const x = L.holeOriginX + column * L.holeSpacing;
      const number = column + 1;

      return `
        <text class="bb-column-label" x="${x}" y="34">${number}</text>
        <text class="bb-column-label" x="${x}" y="193">${number}</text>
      `;
    }
  ).join('');

  // Row labels A-E and F-J.
  const rowLabels = L.strips.map((strip, stripIndex) =>
    Array.from({ length: strip.rows }, (_, row) => {
      const y = strip.startY + row * L.holeSpacing + 3.5;
      const letter = String.fromCharCode(
        65 + stripIndex * 5 + row
      );

      return `
        <text class="bb-row-label" x="15" y="${y}">${letter}</text>
        <text class="bb-row-label" x="${L.width - 15}" y="${y}">${letter}</text>
      `;
    }).join('')
  ).join('');

  const holeCircles = BREADBOARD_HOLES.map(hole => {
    const occupied = insertionsByHole.has(hole.id);
    const highlighted = hole.nodeId === selectedNodeId;

    return `
      <circle
        class="bb-hole-mark ${occupied ? 'occupied' : ''} ${highlighted ? 'net-highlight' : ''}"
        data-hole-id="${hole.id}"
        cx="${hole.x}"
        cy="${hole.y}"
        r="${occupied ? 5 : 2.8}"
        fill="${occupied ? '#2563eb' : '#334155'}"
        fill-opacity="${occupied ? 0.35 : 1}"
        stroke="${occupied ? '#2563eb' : '#94a3b8'}"
        stroke-width="${occupied ? 1.5 : 0.7}"
      />
    `;
  }).join('');

  board.innerHTML = `
    <svg width="${L.width}" height="${L.height}"
         viewBox="0 0 ${L.width} ${L.height}"
         xmlns="http://www.w3.org/2000/svg">

      <defs>
        <linearGradient id="bb-surface" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="100%" stop-color="#edf1f5"/>
        </linearGradient>
      </defs>

      <!-- Board surface -->
      <rect x="1" y="1"
            width="${L.width - 2}" height="${L.height - 2}"
            rx="9" fill="url(#bb-surface)"
            stroke="#aeb8c4" stroke-width="1.5"/>

      <!-- Decorative power rail guides (not electrically connected yet) -->
      <rect class="bb-power-rail" x="12" y="10"
            width="${L.width - 24}" height="16" rx="3"/>
      <path d="M34 18 H${L.width - 18}"
            stroke="#ef4444" stroke-width="1.8"/>

      <text class="bb-rail-label" x="21" y="21" fill="#dc2626">+</text>

      <rect class="bb-power-rail" x="12" y="${L.height - 26}"
            width="${L.width - 24}" height="16" rx="3"/>
      <path d="M34 ${L.height - 18} H${L.width - 18}"
            stroke="#2563eb" stroke-width="1.8"/>

      <text class="bb-rail-label" x="21" y="${L.height - 15}" fill="#2563eb">−</text>

      <!-- Number labels -->
      ${columnLabels}

      <!-- Row labels -->
      ${rowLabels}

      <!-- Center trench -->
      <rect x="12" y="103"
            width="${L.width - 24}" height="14"
            rx="2" fill="#cbd5e1"/>

      <rect x="12" y="104"
            width="${L.width - 24}" height="12"
            fill="#64748b" fill-opacity="0.12"/>

      <path d="M16 110 H${L.width - 16}"
            stroke="#94a3b8" stroke-width="1"
            stroke-dasharray="3 5"/>

      <!-- Connected-hole visual guides -->
      ${connectionGuides}

      <!-- Physical holes -->
      ${holeCircles}
    </svg>
  `;

  const pinLayer = document.createElement('div');
  pinLayer.className = 'pin-terminal-layer bb-hole-layer';

  pinLayer.style.cssText = `
    position:absolute;
    left:0;
    top:0;
    width:${L.width}px;
    height:${L.height}px;
    pointer-events:none;
  `;

  BREADBOARD_HOLES.forEach(hole => {
    const terminal = document.createElement('button');
    terminal.type = 'button';
    terminal.className = 'pin-terminal bb-hole-terminal';

    terminal.dataset.componentId = 'breadboard';
    terminal.dataset.pinId = hole.id;

    const insertion = insertionsByHole.get(hole.id);
    const occupied = !!insertion;
    const highlighted = hole.nodeId === selectedNodeId;

    terminal.title = occupied
      ? `${hole.id} · occupied by ${insertion.componentId}:${insertion.pinId}`
      : `${hole.id} · node ${hole.nodeId}`;

    terminal.setAttribute(
      'aria-label',
      occupied
        ? `Occupied breadboard hole ${hole.id}`
        : `Breadboard hole ${hole.id}`
    );

    terminal.style.cssText = `
      position:absolute;
      left:${hole.x - 6}px;
      top:${hole.y - 6}px;
      width:12px;
      height:12px;
      border-radius:50%;
      border:2px solid ${occupied ? '#2563eb' : 'transparent'};
      background:${occupied ? 'rgba(37,99,235,0.3)' : 'transparent'};
      padding:0;
      pointer-events:auto;
      cursor:crosshair;
      z-index:4;
    `;

    if (highlighted) {
      terminal.classList.add('net-highlight');
    }

    if (
      state.selectedPin &&
      state.selectedPin.componentId === 'breadboard' &&
      state.selectedPin.pinId === hole.id
    ) {
      terminal.classList.add('selected');
    }

    terminal.addEventListener('pointerdown', event => {
      event.preventDefault();
      event.stopPropagation();

      const world = getBreadboardHoleWorldPosition(hole);

      // Wire drawing.
      if (state.activeTool === 'wire' && hooks.startWireDrawingAt) {
        if (
          !ui.pointerOperation ||
          ui.pointerOperation.type !== 'drawing-wire'
        ) {
          hooks.startWireDrawingAt(world, {
            componentId: 'breadboard',
            pinId: hole.id
          });
        }
        return;
      }

      const selectedPin = state.selectedPin;

      // Insert a selected component pin into this hole.
      if (
        selectedPin &&
        selectedPin.componentId !== 'breadboard' &&
        selectedPin.componentId &&
        selectedPin.pinId
      ) {
        const component = getComponent(selectedPin.componentId);
        const def = component && getDef(component.type);

        const validPin = def?.pins?.some(
          pin => pin.id === selectedPin.pinId
        );

        if (!component || !validPin) return;

        const existingInsertion = getInsertion(
          selectedPin.componentId,
          selectedPin.pinId
        );

        if (existingInsertion?.holeId === hole.id) {
          setInsertion(
            selectedPin.componentId,
            selectedPin.pinId,
            null
          );
        } else {
          const occupiedByAnother = (state.insertions || []).some(
            insertion =>
              insertion.holeId === hole.id &&
              !(
                insertion.componentId === selectedPin.componentId &&
                insertion.pinId === selectedPin.pinId
              )
          );

          if (occupiedByAnother) {
            if (hooks.notify) {
              hooks.notify('This breadboard hole is already occupied.');
            }
            return;
          }

          setInsertion(
            selectedPin.componentId,
            selectedPin.pinId,
            hole.id
          );
        }

        if (hooks.pushHistory) hooks.pushHistory();

        if (hooks.setSelection) {
          hooks.setSelection(selectedPin.componentId, selectedPin);
        } else {
          if (hooks.renderAll) hooks.renderAll();
          if (hooks.updateProperties) hooks.updateProperties();
        }

        return;
      }

      // Normal breadboard hole selection.
      if (hooks.setSelection) {
        hooks.setSelection('breadboard', {
          componentId: 'breadboard',
          pinId: hole.id
        });
      }
    });

    pinLayer.appendChild(terminal);
  });

  board.appendChild(pinLayer);

  board.addEventListener('pointerdown', event => {
    if (
      state.activeTool === 'wire' ||
      event.target.closest('.bb-hole-terminal')
    ) return;

    event.preventDefault();
    event.stopPropagation();

    if (hooks.setSelection) {
      hooks.setSelection('breadboard', null);
    }

    ui.pointerOperation = {
      type: 'breadboard',
      startX: event.clientX,
      startY: event.clientY,
      originalX: state.breadboardPos.x,
      originalY: state.breadboardPos.y,
      moved: false
    };
  });

  breadboardHost.appendChild(board);
}
