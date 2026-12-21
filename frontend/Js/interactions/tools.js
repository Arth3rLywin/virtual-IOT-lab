
import { state, ui } from '../state.js';
import { wirePathD, createWire } from '../circuit/wires.js';
import { findNearestPin } from '../circuit/breadboard.js';
import { dom, getWorkspacePoint } from '../rendering/canvas.js';
import { validateCircuit } from '../circuit/validation.js';
import {
  runElectricalSimulation,
  stopElectricalSimulation,
  resetElectricalSimulation
} from '../simulation/engine.js';

export function setActiveTool(tool) {
  state.activeTool = tool;
  document.querySelectorAll('.component-card').forEach(card => {
    card.classList.toggle(
      'active-tool',
      tool === 'wire' && card.dataset.type === 'wire'
    );
  });
  dom.canvasContainer.style.cursor =
    tool === 'wire' ? 'crosshair' : 'default';
}

export function startWireDrawingAt(start, attach) {
  ui.wirePreview = document.createElementNS(
    'http://www.w3.org/2000/svg',
    'path'
  );

  ui.wirePreview.setAttribute(
    'd',
    wirePathD(start.x, start.y, start.x, start.y)
  );
  ui.wirePreview.setAttribute('fill', 'none');
  ui.wirePreview.setAttribute('stroke', '#ef4444');
  ui.wirePreview.setAttribute('stroke-width', '5');
  ui.wirePreview.classList.add('wire-preview');

  dom.wiresLayer.appendChild(ui.wirePreview);

  ui.pointerOperation = {
    type: 'drawing-wire',
    start,
    startAttach: attach,
    moved: false
  };
}

export function startWireDrawing(event) {
  const start = getWorkspacePoint(event);
  const near = findNearestPin(start);
  const origin = near ? { x: near.x, y: near.y } : start;

  const attach = near
    ? { componentId: near.componentId, pinId: near.pinId }
    : null;

  startWireDrawingAt(origin, attach);
}

export function finishWireDrawing(event, hooks = {}) {
  if (!ui.wirePreview) return;

  const endPoint = getWorkspacePoint(event);
  const near = findNearestPin(endPoint);
  const end = near ? { x: near.x, y: near.y } : endPoint;

  const endAttach = near
    ? { componentId: near.componentId, pinId: near.pinId }
    : null;

  ui.wirePreview.remove();
  ui.wirePreview = null;

  if (
    Math.hypot(
      end.x - ui.pointerOperation.start.x,
      end.y - ui.pointerOperation.start.y
    ) > 10
  ) {
    createWire(
      ui.pointerOperation.start,
      end,
      ui.pointerOperation.startAttach,
      endAttach,
      hooks
    );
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

export function runSimulation(hooks = {}) {
  if (state.simRunning) return;

  const validation = validateCircuit();

  log(
    `Circuit validation: ${validation.summary.errors} error(s), ` +
    `${validation.summary.warnings} warning(s).`,
    validation.valid ? 'success' : 'error'
  );

  validation.issues.forEach(issue => {
    log(
      `${issue.severity.toUpperCase()}: ${issue.message}`,
      issue.severity
    );
  });

  if (!validation.valid) {
    resetElectricalSimulation();
    state.simRunning = false;

    document.querySelector('#status-text').textContent =
      'Validation failed';
    document.querySelector('#btn-run').disabled = false;
    document.querySelector('#btn-stop').disabled = true;

    hooks.renderAll?.();

    log(
      'Simulation not started. Fix the circuit errors first.',
      'error'
    );
    return;
  }

  // Run the actual electrical solver.
  const simulation = runElectricalSimulation();

  if (!simulation.success) {
    state.simRunning = false;

    document.querySelector('#status-text').textContent =
      'Simulation failed';
    document.querySelector('#btn-run').disabled = false;
    document.querySelector('#btn-stop').disabled = true;

    hooks.renderAll?.();

    log(`Simulation failed: ${simulation.error}`, 'error');
    return;
  }

  state.simRunning = true;

  document.querySelector('#status-text').textContent =
    validation.summary.warnings > 0
      ? 'Running (with warnings)'
      : 'Running';

  document.querySelector('#btn-run').disabled = true;
  document.querySelector('#btn-stop').disabled = false;

  hooks.renderAll?.();

  log('Electrical simulation completed successfully.', 'success');

  simulation.result.diodeResults.forEach((led, id) => {
    log(
      `LED ${id}: ${led.on ? 'ON' : 'OFF'} | ` +
      `Current: ${(led.current * 1000).toFixed(2)} mA`,
      led.on ? 'success' : 'info'
    );
  });

  log(
    `Solver converged in ${simulation.result.iterations} iteration(s).`,
    'info'
  );
}

export function stopSimulation(hooks = {}) {
  stopElectricalSimulation();
  state.simRunning = false;

  document.querySelector('#status-text').textContent = 'Stopped';
  document.querySelector('#btn-run').disabled = false;
  document.querySelector('#btn-stop').disabled = true;

  hooks.renderAll?.();

  log('Simulation stopped.', 'info');
}

export function resetSimulation(hooks = {}) {
  resetElectricalSimulation();
  state.simRunning = false;

  document.querySelector('#status-text').textContent = 'Ready';
  document.querySelector('#btn-run').disabled = false;
  document.querySelector('#btn-stop').disabled = true;

  hooks.renderAll?.();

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
