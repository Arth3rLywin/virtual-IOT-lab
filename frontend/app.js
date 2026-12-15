
/**
 * Virtual IoT Lab
 * Original UI compatible version
 * Components, breadboard, free rotation, wires, dragging and history.
 */

(() => {
  'use strict';

  // ==================== DOM ====================

  const $ = selector => document.querySelector(selector);

  const canvasContainer = $('#canvas-container');
  const canvas = $('#canvas');
  const breadboardHost = $('#breadboard-host');
  const componentsLayer = $('#components-layer');
  const propertiesContent = $('#properties-content');

  let wiresLayer = $('#wires-layer');

  // Your original HTML uses a DIV for the wire layer.
  // Convert it into an SVG without changing index.html.
  if (wiresLayer && wiresLayer.tagName.toLowerCase() !== 'svg') {
    const svg = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'svg'
    );

    svg.id = 'wires-layer';
    svg.classList.add('wires-layer');

    wiresLayer.replaceWith(svg);
    wiresLayer = svg;
  }

  Object.assign(wiresLayer.style, {
    position: 'absolute',
    inset: '0',
    width: '100%',
    height: '100%',
    overflow: 'visible',
    pointerEvents: 'none',
    zIndex: '5'
  });

  // ==================== STATE ====================

  const state = {
    components: [],
    wires: [],
    activeTool: null,
    selectedId: null,

    hasBreadboard: false,
    breadboardPos: { x: 80, y: 60 },
    breadboardRotation: 0,

    zoom: 1,

    simRunning: false,

    history: [],
    historyIndex: -1,

    nextId: 1
  };

  let pointerOperation = null;
  let wirePreview = null;

  // ==================== UTILITIES ====================

  function createId() {
    return `component-${state.nextId++}`;
  }

  function getComponent(id) {
    return state.components.find(item => item.id === id);
  }

  function getSelectedWire() {
    return state.wires.find(item => item.id === state.selectedId);
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character]);
  }

  function getWorkspacePoint(event) {
    const rect = canvas.getBoundingClientRect();

    return {
      x: (event.clientX - rect.left) / state.zoom,
      y: (event.clientY - rect.top) / state.zoom
    };
  }

  function setSelection(id) {
    state.selectedId = id;

    document.querySelectorAll(
      '.placed-component, .breadboard'
    ).forEach(element => {
      const elementId =
        element.id === 'breadboard'
          ? 'breadboard'
          : element.dataset.id;

      element.classList.toggle(
        'selected',
        elementId === id
      );
    });

    renderWires();
    updateProperties();
    updateSelectionActions();
  }

  function updateSelectionActions() {
    const actions = $('#selection-actions');

    if (actions) {
      actions.style.display = state.selectedId ? 'flex' : 'none';
    }
  }

  // ==================== HISTORY ====================

  function pushHistory() {
    const snapshot = JSON.stringify({
      components: state.components,
      wires: state.wires,
      hasBreadboard: state.hasBreadboard,
      breadboardPos: state.breadboardPos,
      breadboardRotation: state.breadboardRotation,
      nextId: state.nextId
    });

    state.history = state.history.slice(
      0,
      state.historyIndex + 1
    );

    state.history.push(snapshot);

    if (state.history.length > 100) {
      state.history.shift();
    }

    state.historyIndex = state.history.length - 1;

    updateHistoryButtons();
  }

  function restoreSnapshot(snapshot) {
    const data = JSON.parse(snapshot);

    state.components = data.components || [];
    state.wires = data.wires || [];
    state.hasBreadboard = data.hasBreadboard || false;
    state.breadboardPos = data.breadboardPos || {
      x: 80,
      y: 60
    };
    state.breadboardRotation = data.breadboardRotation || 0;
    state.nextId = data.nextId || 1;
    state.selectedId = null;

    renderAll();
    updateProperties();
    updateSelectionActions();
  }

  function undo() {
    if (state.historyIndex <= 0) return;

    state.historyIndex--;

    restoreSnapshot(state.history[state.historyIndex]);
    updateHistoryButtons();
  }

  function redo() {
    if (state.historyIndex >= state.history.length - 1) return;

    state.historyIndex++;

    restoreSnapshot(state.history[state.historyIndex]);
    updateHistoryButtons();
  }

  function updateHistoryButtons() {
    $('#btn-undo').disabled = state.historyIndex <= 0;
    $('#btn-redo').disabled =
      state.historyIndex >= state.history.length - 1;
  }

  // ==================== COMPONENT CREATION ====================

  function addComponent(type, options = {}) {
    if (type === 'breadboard') {
      if (state.hasBreadboard) {
        alert('Only one breadboard is supported currently.');
        return;
      }

      state.hasBreadboard = true;

      state.breadboardPos = {
        x: options.x ?? 100,
        y: options.y ?? 100
      };

      state.breadboardRotation = 0;
      state.selectedId = 'breadboard';

      pushHistory();
      renderAll();
      updateProperties();
      updateSelectionActions();

      return;
    }

    const component = {
      id: createId(),
      type,
      name: options.name || 'LED',
      color: options.color || '#ef4444',
      x: options.x ?? 180,
      y: options.y ?? 180,
      rotation: 0
    };

    state.components.push(component);
    state.selectedId = component.id;

    pushHistory();
    renderAll();
    updateProperties();
    updateSelectionActions();
  }

  // ==================== RENDERING ====================

  function renderAll() {
    renderBreadboard();
    renderComponents();
    renderWires();
    updateSelectionActions();
  }

  // ==================== BREADBOARD ====================

  function renderBreadboard() {
    breadboardHost.innerHTML = '';

    if (!state.hasBreadboard) return;

    const board = document.createElement('div');

    board.id = 'breadboard';
    board.className = 'breadboard';

    board.style.left = `${state.breadboardPos.x}px`;
    board.style.top = `${state.breadboardPos.y}px`;

    board.style.transform =
      `rotate(${state.breadboardRotation}deg)`;

    board.style.transformOrigin = 'center center';
    board.style.zIndex = '2';

    if (state.selectedId === 'breadboard') {
      board.classList.add('selected');
    }

    const holes = (rows, columns, startY) => {
      let result = '';

      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          const x = 28 + column * 13;
          const y = startY + row * 13;

          result += `
            <circle
              cx="${x}"
              cy="${y}"
              r="2.5"
              fill="#64748b"
              stroke="#cbd5e1"
              stroke-width="0.7"
            />
          `;
        }
      }

      return result;
    };

    board.innerHTML = `
      <svg width="450" height="220"
        viewBox="0 0 450 220"
        xmlns="http://www.w3.org/2000/svg">

        <rect x="1" y="1" width="448" height="218"
          rx="9" fill="#f8fafc" stroke="#94a3b8"/>

        <rect x="12" y="12" width="426" height="12"
          rx="3" fill="#fee2e2"/>

        <rect x="12" y="196" width="426" height="12"
          rx="3" fill="#dbeafe"/>

        <path d="M20 18 H430"
          stroke="#ef4444" stroke-width="1.5"/>

        <path d="M20 202 H430"
          stroke="#2563eb" stroke-width="1.5"/>

        <text x="16" y="16" font-size="9" fill="#dc2626">+</text>
        <text x="16" y="207" font-size="9" fill="#2563eb">−</text>

        ${holes(5, 30, 43)}

        <rect x="12" y="104" width="426" height="12"
          fill="#e2e8f0"/>

        ${holes(5, 30, 125)}

        <rect x="12" y="27" width="426" height="166"
          fill="none" stroke="#cbd5e1"
          stroke-dasharray="3 3" opacity="0.5"/>
      </svg>
    `;

    board.addEventListener('pointerdown', event => {
      if (state.activeTool === 'wire') return;

      event.preventDefault();
      event.stopPropagation();

      setSelection('breadboard');

      pointerOperation = {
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

  // ==================== LED COMPONENTS ====================

  function renderComponents() {
    componentsLayer.innerHTML = '';

    state.components.forEach(component => {
      const element = document.createElement('div');

      element.className = 'placed-component';
      element.dataset.id = component.id;

      element.style.left = `${component.x}px`;
      element.style.top = `${component.y}px`;

      element.style.transform =
        `rotate(${component.rotation}deg)`;

      element.style.transformOrigin = 'center center';
      element.style.zIndex = '3';

      if (state.selectedId === component.id) {
        element.classList.add('selected');
      }

      const colorMap = {
        red: '#ef4444',
        green: '#22c55e',
        blue: '#3b82f6'
      };

      const color = component.color;

      element.innerHTML = `
        <svg width="40" height="58"
          viewBox="0 0 40 58"
          xmlns="http://www.w3.org/2000/svg">

          <line x1="14" y1="29" x2="14" y2="56"
            stroke="#94a3b8" stroke-width="2"/>

          <line x1="26" y1="29" x2="26" y2="50"
            stroke="#94a3b8" stroke-width="2"/>

          <path class="led-body"
            d="M10 29 Q10 12 20 7 Q30 12 30 29 Z"
            fill="${color}"
            stroke="${color}"
            stroke-width="1.5"/>

          <ellipse cx="20" cy="29" rx="10" ry="3"
            fill="${color}" opacity="0.7"/>

          <ellipse cx="16" cy="17" rx="3" ry="5"
            fill="white" opacity="0.35"/>
        </svg>

        <span class="component-label">
          ${escapeHTML(component.name)}
        </span>
      `;

      element.addEventListener('pointerdown', event => {
        if (state.activeTool === 'wire') return;

        event.preventDefault();
        event.stopPropagation();

        // Do not rerender here. That would interrupt dragging.
        setSelection(component.id);

        pointerOperation = {
          type: 'component',
          id: component.id,
          startX: event.clientX,
          startY: event.clientY,
          originalX: component.x,
          originalY: component.y,
          moved: false
        };
      });

      componentsLayer.appendChild(element);
    });
  }

  // ==================== WIRES ====================

  function renderWires() {
    wiresLayer.innerHTML = '';

    state.wires.forEach(wire => {
      const line = document.createElementNS(
        'http://www.w3.org/2000/svg',
        'line'
      );

      line.setAttribute('x1', wire.x1);
      line.setAttribute('y1', wire.y1);
      line.setAttribute('x2', wire.x2);
      line.setAttribute('y2', wire.y2);
      line.setAttribute('stroke', wire.color);
      line.setAttribute('stroke-width', '4');
      line.setAttribute('stroke-linecap', 'round');

      line.style.pointerEvents = 'stroke';
      line.style.cursor = 'pointer';

      line.classList.add('wire-line');

      if (state.selectedId === wire.id) {
        line.classList.add('selected');
      }

      line.addEventListener('pointerdown', event => {
        if (state.activeTool === 'wire') return;

        event.stopPropagation();
        setSelection(wire.id);
      });

      wiresLayer.appendChild(line);

      if (state.selectedId === wire.id) {
        createWireHandle(wire, 'start');
        createWireHandle(wire, 'end');
      }
    });
  }

  function createWireHandle(wire, endpoint) {
    const circle = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'circle'
    );

    const isStart = endpoint === 'start';

    circle.setAttribute('cx', isStart ? wire.x1 : wire.x2);
    circle.setAttribute('cy', isStart ? wire.y1 : wire.y2);
    circle.setAttribute('r', '7');
    circle.setAttribute('fill', '#2563eb');
    circle.setAttribute('stroke', '#ffffff');
    circle.setAttribute('stroke-width', '2');

    circle.style.pointerEvents = 'all';
    circle.style.cursor = 'grab';

    circle.classList.add('wire-handle');

    circle.addEventListener('pointerdown', event => {
      event.preventDefault();
      event.stopPropagation();

      pointerOperation = {
        type: 'wire-endpoint',
        wireId: wire.id,
        endpoint,
        moved: false
      };
    });

    wiresLayer.appendChild(circle);
  }

  function createWire(start, end) {
    const wire = {
      id: `wire-${state.nextId++}`,
      x1: start.x,
      y1: start.y,
      x2: end.x,
      y2: end.y,
      color: '#ef4444'
    };

    state.wires.push(wire);
    state.selectedId = wire.id;

    pushHistory();
    renderAll();
    updateProperties();
  }

  function startWireDrawing(event) {
    const start = getWorkspacePoint(event);

    wirePreview = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'line'
    );

    wirePreview.setAttribute('x1', start.x);
    wirePreview.setAttribute('y1', start.y);
    wirePreview.setAttribute('x2', start.x);
    wirePreview.setAttribute('y2', start.y);
    wirePreview.setAttribute('stroke', '#ef4444');
    wirePreview.setAttribute('stroke-width', '4');
    wirePreview.setAttribute('stroke-linecap', 'round');

    wirePreview.classList.add('wire-preview');

    wiresLayer.appendChild(wirePreview);

    pointerOperation = {
      type: 'drawing-wire',
      start,
      moved: false
    };
  }

  // ==================== PROPERTIES ====================

  function addPropertyInput(labelText, value, onChange, type = 'text') {
    const group = document.createElement('div');
    group.className = 'prop-group';

    const row = document.createElement('div');
    row.className = 'prop-row';

    const label = document.createElement('label');
    label.className = 'prop-label';
    label.textContent = labelText;

    const input = document.createElement('input');
    input.className = 'prop-input';
    input.type = type;
    input.value = value;

    input.addEventListener('input', () => onChange(input.value));

    row.append(label, input);
    group.appendChild(row);
    propertiesContent.appendChild(group);

    return input;
  }

  function addRotationControl(object, isBreadboard = false) {
    const group = document.createElement('div');
    group.className = 'prop-group';

    const title = document.createElement('div');
    title.className = 'prop-group-title';
    title.textContent = `Rotation: ${object.rotation}°`;

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '359';
    slider.value = object.rotation;
    slider.style.width = '100%';

    slider.addEventListener('input', () => {
      const rotation = Number(slider.value);

      object.rotation = rotation;
      title.textContent = `Rotation: ${rotation}°`;

      if (isBreadboard) {
        state.breadboardRotation = rotation;

        const board = $('#breadboard');

        if (board) {
          board.style.transform = `rotate(${rotation}deg)`;
        }
      } else {
        const element = document.querySelector(
          `[data-id="${object.id}"]`
        );

        if (element) {
          element.style.transform = `rotate(${rotation}deg)`;
        }
      }
    });

    slider.addEventListener('change', pushHistory);

    group.append(title, slider);
    propertiesContent.appendChild(group);
  }

  function updateProperties() {
    propertiesContent.innerHTML = '';

    if (state.selectedId === 'breadboard' && state.hasBreadboard) {
      propertiesContent.innerHTML = `
        <div class="prop-group-title">Breadboard</div>
      `;

      addRotationControl({
        rotation: state.breadboardRotation
      }, true);

      return;
    }

    const component = getComponent(state.selectedId);

    if (component) {
      propertiesContent.innerHTML = `
        <div class="prop-group-title">
          ${escapeHTML(component.name)}
        </div>
      `;

      addPropertyInput('Name', component.name, value => {
        component.name = value;

        const label = document.querySelector(
          `[data-id="${component.id}"] .component-label`
        );

        if (label) label.textContent = value;
      });

      addPropertyInput('Color', component.color, value => {
        component.color = value;

        const body = document.querySelector(
          `[data-id="${component.id}"] .led-body`
        );

        if (body) {
          body.setAttribute('fill', value);
          body.setAttribute('stroke', value);
        }
      }, 'color');

      addRotationControl(component);

      return;
    }

    const wire = getSelectedWire();

    if (wire) {
      propertiesContent.innerHTML = `
        <div class="prop-group-title">Wire</div>
      `;

      addPropertyInput('Wire color', wire.color, value => {
        wire.color = value;
        renderWires();
      }, 'color');

      return;
    }

    propertiesContent.innerHTML = `
      <div class="empty-state">
        <p>Select a component or wire to view its properties.</p>
      </div>
    `;
  }

  // ==================== ROTATION ====================

  function rotateSelected() {
    if (state.selectedId === 'breadboard') {
      state.breadboardRotation =
        (state.breadboardRotation + 90) % 360;
    } else {
      const component = getComponent(state.selectedId);

      if (!component) return;

      component.rotation =
        (component.rotation + 90) % 360;
    }

    pushHistory();
    renderAll();
    updateProperties();
  }

  // ==================== DELETE ====================

  function deleteSelected() {
    if (!state.selectedId) return;

    if (state.selectedId === 'breadboard') {
      state.hasBreadboard = false;
    } else {
      state.components = state.components.filter(
        component => component.id !== state.selectedId
      );

      state.wires = state.wires.filter(
        wire => wire.id !== state.selectedId
      );
    }

    state.selectedId = null;

    pushHistory();
    renderAll();
    updateProperties();
  }

  // ==================== POINTER DRAGGING ====================

  document.addEventListener('pointermove', event => {
    if (!pointerOperation) return;

    const operation = pointerOperation;

    if (operation.type === 'drawing-wire') {
      const point = getWorkspacePoint(event);

      wirePreview.setAttribute('x2', point.x);
      wirePreview.setAttribute('y2', point.y);

      operation.moved = true;
      return;
    }

    if (operation.type === 'wire-endpoint') {
      const wire = state.wires.find(
        item => item.id === operation.wireId
      );

      if (!wire) return;

      const point = getWorkspacePoint(event);

      if (operation.endpoint === 'start') {
        wire.x1 = point.x;
        wire.y1 = point.y;
      } else {
        wire.x2 = point.x;
        wire.y2 = point.y;
      }

      operation.moved = true;
      renderWires();
      return;
    }

    const dx = (event.clientX - operation.startX) / state.zoom;
    const dy = (event.clientY - operation.startY) / state.zoom;

    if (operation.type === 'component') {
      const component = getComponent(operation.id);

      if (!component) return;

      component.x = operation.originalX + dx;
      component.y = operation.originalY + dy;

      const element = document.querySelector(
        `[data-id="${component.id}"]`
      );

      if (element) {
        element.style.left = `${component.x}px`;
        element.style.top = `${component.y}px`;
      }

      operation.moved = true;
      return;
    }

    if (operation.type === 'breadboard') {
      state.breadboardPos.x = operation.originalX + dx;
      state.breadboardPos.y = operation.originalY + dy;

      const board = $('#breadboard');

      if (board) {
        board.style.left = `${state.breadboardPos.x}px`;
        board.style.top = `${state.breadboardPos.y}px`;
      }

      operation.moved = true;
    }
  });

  document.addEventListener('pointerup', event => {
    if (!pointerOperation) return;

    const operation = pointerOperation;
    pointerOperation = null;

    if (operation.type === 'drawing-wire') {
      if (wirePreview) {
        const end = getWorkspacePoint(event);

        wirePreview.remove();
        wirePreview = null;

        const dx = end.x - operation.start.x;
        const dy = end.y - operation.start.y;

        if (Math.hypot(dx, dy) > 10) {
          createWire(operation.start, end);
        }
      }

      return;
    }

    if (operation.moved) {
      pushHistory();
    }

    renderAll();
    updateProperties();
  });

  document.addEventListener('pointercancel', () => {
    if (wirePreview) {
      wirePreview.remove();
      wirePreview = null;
    }

    pointerOperation = null;

    renderAll();
    updateProperties();
  });

  // ==================== LIBRARY DRAG AND DROP ====================

  function setupLibraryDrag() {
    document.querySelectorAll('.component-card').forEach(card => {
      // Wire is a click-to-activate tool, not a draggable component.
      if (card.dataset.type === 'wire') {
        card.addEventListener('click', () => {
          setActiveTool(
            state.activeTool === 'wire' ? null : 'wire'
          );
        });

        return;
      }

      card.addEventListener('dragstart', event => {
        const data = {
          type: card.dataset.type,
          name: card.dataset.name,
          color: card.dataset.color
        };

        event.dataTransfer.setData(
          'application/json',
          JSON.stringify(data)
        );

        card.classList.add('dragging');
      });

      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
      });
    });

    canvasContainer.addEventListener('dragover', event => {
      event.preventDefault();
    });

    canvasContainer.addEventListener('drop', event => {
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

      if (data.type === 'breadboard') {
        addComponent('breadboard', {
          x: point.x,
          y: point.y
        });
      } else {
        addComponent(data.type, {
          name: data.name,
          color: data.color,
          x: point.x,
          y: point.y
        });
      }
    });
  }

  // ==================== WIRE TOOL ====================

  function setActiveTool(tool) {
    state.activeTool = tool;

    document.querySelectorAll('.component-card').forEach(card => {
      card.classList.toggle(
        'active-tool',
        tool === 'wire' && card.dataset.type === 'wire'
      );
    });

    canvasContainer.style.cursor =
      tool === 'wire' ? 'crosshair' : 'default';

    const hint = $('#workspace-hint');

    if (hint) {
      hint.textContent = tool === 'wire'
        ? 'Click and drag to draw a wire. Press Escape to exit.'
        : 'Drag components from the library onto the breadboard';
    }
  }

  canvasContainer.addEventListener('pointerdown', event => {
    if (
      event.target.closest('.placed-component') ||
      event.target.closest('.breadboard') ||
      event.target.closest('.wire-handle') ||
      event.target.closest('.wire-line')
    ) {
      return;
    }

    if (state.activeTool === 'wire') {
      startWireDrawing(event);
      return;
    }

    setSelection(null);
  });

  // ==================== ZOOM ====================

  function updateZoom() {
    canvas.style.transform =
      `scale(${state.zoom})`;

    const label = $('#zoom-level');

    if (label) {
      label.textContent = `${Math.round(state.zoom * 100)}%`;
    }
  }

  function zoomIn() {
    state.zoom = clamp(state.zoom + 0.1, 0.3, 2);
    updateZoom();
  }

  function zoomOut() {
    state.zoom = clamp(state.zoom - 0.1, 0.3, 2);
    updateZoom();
  }

  function resetZoom() {
    state.zoom = 1;
    updateZoom();
  }

  // ==================== SIMULATION ====================

  function runSimulation() {
    state.simRunning = true;

    $('#status-text').textContent = 'Running (visual preview only)';
    $('#status-dot').className = 'status-dot running';

    $('#btn-run').disabled = true;
    $('#btn-stop').disabled = false;

    log('Simulation started. Electrical simulation is not implemented yet.', 'info');
  }

  function stopSimulation() {
    state.simRunning = false;

    $('#status-text').textContent = 'Ready';
    $('#status-dot').className = 'status-dot idle';

    $('#btn-run').disabled = false;
    $('#btn-stop').disabled = true;

    log('Simulation stopped.', 'info');
  }

  function resetSimulation() {
    stopSimulation();

    document.querySelectorAll('.placed-component').forEach(element => {
      element.classList.remove('led-on');
    });

    log('Simulation reset.', 'info');
  }

  function log(message, type = 'info') {
    const output = $('#console-output');

    if (!output) return;

    const line = document.createElement('div');
    line.className = `log-line ${type}`;
    line.textContent = `[System] ${message}`;

    output.appendChild(line);
    output.scrollTop = output.scrollHeight;
  }

  // ==================== SAVE ====================

  function saveCircuit() {
    const data = {
      projectName: $('#project-name').value,
      components: state.components,
      wires: state.wires,
      hasBreadboard: state.hasBreadboard,
      breadboardPos: state.breadboardPos,
      breadboardRotation: state.breadboardRotation
    };

    const blob = new Blob(
      [JSON.stringify(data, null, 2)],
      { type: 'application/json' }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'virtual-iot-circuit.json';
    link.click();

    URL.revokeObjectURL(url);

    log('Circuit saved.', 'success');
  }

  // ==================== UI EVENTS ====================

  function setupUI() {
    // Category expand/collapse
    document.querySelectorAll('.category-toggle').forEach(button => {
      button.addEventListener('click', () => {
        if (button.disabled) return;

        button.classList.toggle('open');
      });
    });

    // Component search
    $('#component-search').addEventListener('input', event => {
      const query = event.target.value.toLowerCase();

      document.querySelectorAll('.component-card').forEach(card => {
        const name = card.dataset.name.toLowerCase();

        card.style.display = name.includes(query)
          ? 'flex'
          : 'none';
      });
    });

    // Bottom panel
    $('#btn-panel-toggle').addEventListener('click', () => {
      $('#bottom-panel').classList.toggle('expanded');
    });
  }

  // ==================== EVENT BINDINGS ====================

  function setupEvents() {
    $('#btn-undo').addEventListener('click', undo);
    $('#btn-redo').addEventListener('click', redo);

    $('#btn-rotate').addEventListener('click', rotateSelected);
    $('#btn-delete').addEventListener('click', deleteSelected);

    $('#btn-zoom-in').addEventListener('click', zoomIn);
    $('#btn-zoom-out').addEventListener('click', zoomOut);
    $('#btn-zoom-reset').addEventListener('click', resetZoom);

    $('#btn-run').addEventListener('click', runSimulation);
    $('#btn-stop').addEventListener('click', stopSimulation);
    $('#btn-reset').addEventListener('click', resetSimulation);

    $('#btn-save').addEventListener('click', saveCircuit);

    document.addEventListener('keydown', event => {
      const tag = event.target.tagName;

      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT'
      ) {
        return;
      }

      if (event.key.toLowerCase() === 'r') {
        rotateSelected();
      }

      if (event.key === 'Delete' || event.key === 'Backspace') {
        deleteSelected();
      }

      if (event.key === 'Escape') {
        setActiveTool(null);
        setSelection(null);
      }

      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'z'
      ) {
        event.preventDefault();
        undo();
      }

      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === 'y'
      ) {
        event.preventDefault();
        redo();
      }
    });
  }

  // ==================== INITIALIZATION ====================

  function init() {
    setupLibraryDrag();
    setupEvents();
    setupUI();

    pushHistory();

    renderAll();
    updateProperties();
    updateZoom();
    updateSelectionActions();

    log('Virtual IoT Lab ready.');
  }

  init();

})();
