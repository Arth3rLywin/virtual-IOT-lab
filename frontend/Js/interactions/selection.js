import { state, getComponent, getSelectedWire, getDef, hasPins, escapeHTML, resolveColor } from '../state.js';
import { BREADBOARD_HOLE_BY_ID } from '../circuit/breadboard.js';
import { getElectricalConnectivity, makeEndpointId } from '../circuit/connectivity.js';
import { updateAttachedWires } from '../circuit/wires.js';
import { renderResistorSVG } from '../rendering/components.js';
import { dom } from '../rendering/canvas.js';
import { syncBreadboardPlacements } from '../circuit/placement.js';
import { simulationState, setDigitalOutput } from '../simulation/simulation-state.js';

function normalizeAngle(deg) {
  const n = Number(deg);
  if (!Number.isFinite(n)) return 0;
  return ((n % 360) + 360) % 360;
}

export function updateSelectionActions() {
  const actions = document.querySelector('#selection-actions');
  if (actions) actions.style.display = state.selectedId ? 'flex' : 'none';
}

export function setSelection(id, pinRef = null, hooks = {}) {
  state.selectedId = id;
  state.selectedPin = pinRef;

  document.querySelectorAll('.placed-component, .breadboard').forEach(el => {
    const elId = el.id === 'breadboard' ? 'breadboard' : el.dataset.id;
    el.classList.toggle('selected', elId === id && !pinRef);
  });
  document.querySelectorAll('.pin-terminal').forEach(el => {
    const match = pinRef && el.dataset.componentId === pinRef.componentId && el.dataset.pinId === pinRef.pinId;
    el.classList.toggle('selected', !!match);
  });

  if (hooks.renderWires) hooks.renderWires();
  updateProperties(hooks);
  updateSelectionActions();
}

function addStaticRow(labelText, valueHtml) {
  const row = document.createElement('div');
  row.className = 'prop-row';
  row.innerHTML = `<span class="prop-label">${escapeHTML(labelText)}</span><span class="prop-value">${valueHtml}</span>`;
  dom.propertiesContent.appendChild(row);
}

function applyRotation(angle, hooks = {}, { commit = true, rebuildPanel = false } = {}) {
  const deg = normalizeAngle(angle);

  if (state.selectedId === 'breadboard' && state.hasBreadboard) {
    state.breadboardRotation = deg;

    // Recalculate positions and rotations of inserted components.
    syncBreadboardPlacements();

    // Update wires attached to the breadboard and moved components.
    updateAttachedWires('breadboard');

    const insertedComponentIds = new Set(
      (state.insertions || []).map(item => item.componentId)
    );

    insertedComponentIds.forEach(componentId => {
      updateAttachedWires(componentId);
    });

  } else {
    const component = getComponent(state.selectedId);
    if (!component) return;

    component.rotation = deg;
    if (hasPins(component)) updateAttachedWires(component.id);
  }

  if (hooks.renderAll) hooks.renderAll();
  if (commit && hooks.pushHistory) hooks.pushHistory();
  if (rebuildPanel) updateProperties(hooks);
}

function addRotationControls(currentAngle, hooks = {}) {
  const deg = normalizeAngle(currentAngle);

  const group = document.createElement('div');
  group.className = 'prop-group';
  group.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin-top:8px;';

  const header = document.createElement('div');
  header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;';

  const label = document.createElement('label');
  label.className = 'prop-label';
  label.textContent = 'Rotation';

  const readouts = document.createElement('div');
  readouts.style.cssText = 'display:flex;align-items:center;gap:6px;';

  const num = document.createElement('input');
  num.type = 'number';
  num.min = '0';
  num.max = '360';
  num.step = '1';
  num.value = String(deg);
  num.style.width = '64px';

  const snapBtn = document.createElement('button');
  snapBtn.type = 'button';
  snapBtn.className = 'tool-btn';
  snapBtn.textContent = '+90°';
  snapBtn.title = 'Rotate 90 degrees';

  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = '0';
  slider.max = '360';
  slider.step = '1';
  slider.value = String(deg);
  slider.style.width = '100%';

  slider.addEventListener('input', () => {
    num.value = slider.value;
    applyRotation(slider.value, hooks, { commit: false, rebuildPanel: false });
  });

  slider.addEventListener('change', () => {
    const clean = normalizeAngle(slider.value);
    slider.value = String(clean);
    num.value = String(clean);
    applyRotation(clean, hooks, { commit: true, rebuildPanel: false });
  });

  num.addEventListener('change', () => {
    const clean = normalizeAngle(num.value);
    slider.value = String(clean);
    num.value = String(clean);
    applyRotation(clean, hooks, { commit: true, rebuildPanel: false });
  });

  snapBtn.addEventListener('click', () => {
    const next = normalizeAngle(Number(slider.value) + 90);
    slider.value = String(next);
    num.value = String(next);
    applyRotation(next, hooks, { commit: true, rebuildPanel: false });
  });

  readouts.append(num, snapBtn);
  header.append(label, readouts);
  group.append(header, slider);
  dom.propertiesContent.appendChild(group);
}


function addDigitalPinControls(component, definition) {
  const digitalPins = (definition?.pins || []).filter(pin =>
    pin.capabilities?.includes('digital')
  );

  if (!digitalPins.length) return;

  const heading = document.createElement('div');
  heading.className = 'prop-group';
  heading.style.cssText =
    'display:flex;flex-direction:column;gap:10px;margin-top:12px;';

  const title = document.createElement('label');
  title.className = 'prop-label';
  title.textContent = 'Digital Pin Outputs';

  heading.appendChild(title);

  digitalPins.forEach(pin => {
    const key = `${component.id}:${pin.id}`;

    const row = document.createElement('div');
    row.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:12px;';

    const label = document.createElement('span');
    label.className = 'prop-label';
    label.textContent = pin.label || pin.id;

    const select = document.createElement('select');
    select.style.maxWidth = '110px';

    const isConfigured = simulationState.digitalOutputs.has(key);
    const currentValue = simulationState.digitalOutputs.get(key);

    const options = [
      { value: 'input', text: 'INPUT' },
      { value: 'low', text: 'LOW' },
      { value: 'high', text: 'HIGH' }
    ];

    options.forEach(option => {
      const element = document.createElement('option');
      element.value = option.value;
      element.textContent = option.text;
      select.appendChild(element);
    });

    select.value = !isConfigured
      ? 'input'
      : currentValue === 1 ? 'high' : 'low';

    select.addEventListener('change', () => {
      if (select.value === 'input') {
        simulationState.digitalOutputs.delete(key);
      } else {
        setDigitalOutput(
          component.id,
          pin.id,
          select.value === 'high'
        );
      }
    });

    row.append(label, select);
    heading.appendChild(row);
  });

  dom.propertiesContent.appendChild(heading);
}


export function updateProperties(hooks = {}) {
  dom.propertiesContent.innerHTML = '';

  if (state.selectedPin && state.selectedPin.componentId === 'breadboard') {
    const hole = BREADBOARD_HOLE_BY_ID[state.selectedPin.pinId];
    if (hole) {
      addStaticRow('Hole ID', escapeHTML(hole.id));
      addStaticRow('Strip', escapeHTML(hole.strip));
      addStaticRow('Node', escapeHTML(hole.nodeId));
      const net = getElectricalConnectivity().endpointToNet.get(makeEndpointId('breadboard', hole.id));
      addStaticRow('Net', net ? escapeHTML(net) : 'Isolated');
      return;
    }
  }

  if (state.selectedId === 'breadboard' && state.hasBreadboard) {
    addStaticRow('Component', 'Breadboard');
    addRotationControls(state.breadboardRotation, hooks);
    return;
  }

  const component = getComponent(state.selectedId);
  if (component) {
    const def = getDef(component.type);
    addStaticRow('Name', escapeHTML(component.name));
    addStaticRow('Type', escapeHTML(component.type));
    addRotationControls(component.rotation ?? 0, hooks);

    if (
      component.type === 'arduino-uno' ||
      component.type === 'esp32-devkit'
    ) {
      addDigitalPinControls(component, def);
    }

    if (component.type === 'resistor' || (def && def.category === 'passive')) {
      const ohms = component.resistance ?? (def && def.defaultResistance) ?? 220;
      const group = document.createElement('div');
      group.className = 'prop-group';
      group.innerHTML = `<label class="prop-label">Resistance (Ω)</label>`;
      const input = document.createElement('input');
      input.type = 'number';
      input.min = '0.001';
      input.step = 'any';
      input.value = String(ohms);
      input.addEventListener('change', () => {
        const val = Number(input.value);
        if (!Number.isFinite(val) || val <= 0) return;
        component.resistance = val;
        const el = document.querySelector(`[data-id="${component.id}"]`);
        const svgWrap = el && el.querySelector('svg');
        if (svgWrap && def) svgWrap.outerHTML = renderResistorSVG(component, def);
        if (hooks.pushHistory) hooks.pushHistory();
      });
      group.appendChild(input);
      dom.propertiesContent.appendChild(group);
    } else if (component.type === 'led' || (def && def.category === 'led')) {
      const input = document.createElement('input');
      input.type = 'color';
      input.value = resolveColor(component.color);
      input.addEventListener('input', () => {
        component.color = input.value;
        const body = document.querySelector(`[data-id="${component.id}"] .led-body`);
        if (body) { body.setAttribute('fill', input.value); body.setAttribute('stroke', input.value); }
      });
      input.addEventListener('change', () => { if (hooks.pushHistory) hooks.pushHistory(); });
      dom.propertiesContent.appendChild(input);
    }
    return;
  }

  const wire = getSelectedWire();
  if (wire) {
    addStaticRow('Wire ID', escapeHTML(wire.id));
    return;
  }

  dom.propertiesContent.innerHTML = '<div class="empty-state"><p>Select a component, pin, or wire to view its properties.</p></div>';
}

export function rotateSelected(hooks = {}) {
  if (state.selectedId === 'breadboard') {
    applyRotation((state.breadboardRotation || 0) + 90, hooks, { commit: true, rebuildPanel: true });
  } else {
    const component = getComponent(state.selectedId);
    if (!component) return;
    applyRotation((component.rotation || 0) + 90, hooks, { commit: true, rebuildPanel: true });
  }
}

export function deleteSelected(hooks = {}) {
  if (!state.selectedId) return;
  if (state.selectedId === 'breadboard') {
    state.hasBreadboard = false;
    state.wires = state.wires.filter(w => !(w.startAttach?.componentId === 'breadboard' || w.endAttach?.componentId === 'breadboard'));
  } else {
    const id = state.selectedId;
    state.components = state.components.filter(c => c.id !== id);
    state.wires = state.wires.filter(w => w.id !== id && w.startAttach?.componentId !== id && w.endAttach?.componentId !== id);
  }
  state.selectedId = null;
  state.selectedPin = null;
  if (hooks.pushHistory) hooks.pushHistory();
  if (hooks.renderAll) hooks.renderAll();
  updateProperties(hooks);
  updateSelectionActions();
}