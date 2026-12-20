import { state, ui } from '../state.js';
import { wirePathD, createWire } from '../circuit/wires.js';
import { findNearestPin } from '../circuit/breadboard.js';
import { dom, getWorkspacePoint } from '../rendering/canvas.js';
import { validateCircuit } from '../circuit/validation.js';

export function setActiveTool(tool) {
  state.activeTool = tool;
  document.querySelectorAll('.component-card').forEach(card => {
    card.classList.toggle('active-tool', tool === 'wire' && card.dataset.type === 'wire');
  });
  dom.canvasContainer.style.cursor = tool === 'wire' ? 'crosshair' : 'default';
}

export function startWireDrawingAt(start, attach) {
  ui.wirePreview = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  ui.wirePreview.setAttribute('d', wirePathD(start.x, start.y, start.x, start.y));
  ui.wirePreview.setAttribute('fill', 'none');
  ui.wirePreview.setAttribute('stroke', '#ef4444');
  ui.wirePreview.setAttribute('stroke-width', '5');
  ui.wirePreview.classList.add('wire-preview');
  dom.wiresLayer.appendChild(ui.wirePreview);
  ui.pointerOperation = { type: 'drawing-wire', start, startAttach: attach, moved: false };
}

export function startWireDrawing(event) {
  const start = getWorkspacePoint(event);
  const near = findNearestPin(start);
  const origin = near ? { x: near.x, y: near.y } : start;
  const attach = near ? { componentId: near.componentId, pinId: near.pinId } : null;
  startWireDrawingAt(origin, attach);
}

export function finishWireDrawing(event, hooks = {}) {
  if (!ui.wirePreview) return;
  const endPoint = getWorkspacePoint(event);
  const near = findNearestPin(endPoint);
  const end = near ? { x: near.x, y: near.y } : endPoint;
  const endAttach = near ? { componentId: near.componentId, pinId: near.pinId } : null;
  ui.wirePreview.remove();
  ui.wirePreview = null;
  if (Math.hypot(end.x - ui.pointerOperation.start.x, end.y - ui.pointerOperation.start.y) > 10) {
    createWire(ui.pointerOperation.start, end, ui.pointerOperation.startAttach, endAttach, hooks);
  }
}

export function log(message, type = 'info') {
  const output = document.querySelector('#console-output');
  if (!output) return;
  const line = document.createElement('div');
  line.className = `log-line ${type}`;
  line.textContent = `[System] ${message}`;
  output.appendChild(line);
  output.scrollTop = output.scrollHeight;
}


export function runSimulation() {
  if (state.simRunning) return;

  const result = validateCircuit();

  log(
    `Circuit validation: ${result.summary.errors} error(s), ${result.summary.warnings} warning(s).`,
    result.valid ? 'success' : 'error'
  );

  result.issues.forEach(issue => {
    const prefix = issue.severity.toUpperCase();
    log(`${prefix}: ${issue.message}`, issue.severity);
  });

  if (!result.valid) {
    state.simRunning = false;

    document.querySelector('#status-text').textContent = 'Validation failed';
    document.querySelector('#btn-run').disabled = false;
    document.querySelector('#btn-stop').disabled = true;

    log('Simulation not started. Fix the circuit errors first.', 'error');
    return;
  }

  state.simRunning = true;

  document.querySelector('#status-text').textContent =
    result.summary.warnings > 0
      ? 'Running (with warnings)'
      : 'Running (visual preview only)';

  document.querySelector('#btn-run').disabled = true;
  document.querySelector('#btn-stop').disabled = false;

  log('Simulation started.', 'success');
}


export function stopSimulation() {
  state.simRunning = false;
  document.querySelector('#status-text').textContent = 'Ready';
  document.querySelector('#btn-run').disabled = false;
  document.querySelector('#btn-stop').disabled = true;
  log('Simulation stopped.', 'info');
}

export function resetSimulation() {
  stopSimulation();
  document.querySelectorAll('.placed-component').forEach(el => el.classList.remove('led-on'));
  log('Simulation reset.', 'info');
}

export function saveCircuit() {
  const data = {
    projectName: document.querySelector('#project-name').value,
    components: state.components,
    wires: state.wires,
    hasBreadboard: state.hasBreadboard,
    breadboardPos: state.breadboardPos,
    breadboardRotation: state.breadboardRotation
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'virtual-iot-circuit.json';
  link.click();
  URL.revokeObjectURL(url);
  log('Circuit saved.', 'success');
}
