import { state } from './state.js';
import { dom, renderAll, renderWires, updateZoom, zoomIn, zoomOut, resetZoom } from './rendering/canvas.js';
import { pushHistory, undo, redo } from './history.js';
import { setSelection, updateProperties, updateSelectionActions, rotateSelected, deleteSelected } from './interactions/selection.js';
import { setActiveTool, startWireDrawing, startWireDrawingAt, runSimulation, stopSimulation, resetSimulation, saveCircuit, log } from './interactions/tools.js';
import { setupLibraryDrag, bindPointerHandlers } from './interactions/drag-drop.js';
import { setupTheme } from './theme.js';

const hooks = {
  pushHistory: () => pushHistory(hooks),
  renderAll: () => renderAll(hooks),
  renderWires: () => renderWires(hooks),
  updateProperties: () => updateProperties(hooks),
  updateSelectionActions,
  setSelection: (id, pinRef) => setSelection(id, pinRef, hooks),
  startWireDrawingAt
};

function setupUI() {
  document.querySelectorAll('.category-toggle').forEach(btn => {
    btn.addEventListener('click', () => { if (!btn.disabled) btn.classList.toggle('open'); });
  });
  const search = document.querySelector('#component-search');
  if (search) {
    search.addEventListener('input', e => {
      const q = e.target.value.toLowerCase();
      document.querySelectorAll('.component-card').forEach(card => {
        card.style.display = (card.dataset.name || '').toLowerCase().includes(q) ? 'flex' : 'none';
      });
    });
  }
  const panelToggle = document.querySelector('#btn-panel-toggle');
  if (panelToggle) {
    panelToggle.addEventListener('click', () => document.querySelector('#bottom-panel').classList.toggle('expanded'));
  }
}

function setupEvents() {
  document.querySelector('#btn-undo').addEventListener('click', () => undo(hooks));
  document.querySelector('#btn-redo').addEventListener('click', () => redo(hooks));
  document.querySelector('#btn-rotate').addEventListener('click', () => rotateSelected(hooks));
  document.querySelector('#btn-delete').addEventListener('click', () => deleteSelected(hooks));
  document.querySelector('#btn-zoom-in').addEventListener('click', zoomIn);
  document.querySelector('#btn-zoom-out').addEventListener('click', zoomOut);
  document.querySelector('#btn-zoom-reset').addEventListener('click', resetZoom);
  document.querySelector('#btn-run').addEventListener('click', () => runSimulation(hooks));
  document.querySelector('#btn-stop').addEventListener('click', () => stopSimulation(hooks));
  document.querySelector('#btn-reset').addEventListener('click', () => resetSimulation(hooks));
  document.querySelector('#btn-save').addEventListener('click', saveCircuit);

  dom.canvasContainer.addEventListener('pointerdown', event => {
    if (event.target.closest('.placed-component, .breadboard, .wire-handle, .wire-line, .pin-terminal')) return;
    if (state.activeTool === 'wire') { startWireDrawing(event); return; }
    setSelection(null, null, hooks);
  });

  document.addEventListener('keydown', event => {
    const tag = event.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (event.key.toLowerCase() === 'r') rotateSelected(hooks);
    if (event.key === 'Delete' || event.key === 'Backspace') deleteSelected(hooks);
    if (event.key === 'Escape') { setActiveTool(null); setSelection(null, null, hooks); }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); undo(hooks); }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') { event.preventDefault(); redo(hooks); }
  });
}

function init() {
  setupTheme();
  setupLibraryDrag(hooks);
  bindPointerHandlers(hooks);
  setupEvents();
  setupUI();
  pushHistory(hooks);
  renderAll(hooks);
  updateProperties(hooks);
  updateZoom();
  updateSelectionActions();
  log('Virtual IoT Lab modular workspace ready.');
}

init();