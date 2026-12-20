import { state } from './state.js';

export function pushHistory(hooks = {}) {
  const snapshot = JSON.stringify({
    components: state.components,
    wires: state.wires,
    insertions: state.insertions || [],
    hasBreadboard: state.hasBreadboard,
    breadboardPos: state.breadboardPos,
    breadboardRotation: state.breadboardRotation,
    nextId: state.nextId
  });
  state.history = state.history.slice(0, state.historyIndex + 1);
  state.history.push(snapshot);
  if (state.history.length > 100) state.history.shift();
  state.historyIndex = state.history.length - 1;
  updateHistoryButtons();
  if (hooks.onPush) hooks.onPush();
}

export function restoreSnapshot(snapshot, hooks = {}) {
  const data = JSON.parse(snapshot);
  state.components = data.components || [];
  state.wires = data.wires || [];
  state.insertions = data.insertions || [];
  state.hasBreadboard = data.hasBreadboard || false;
  state.breadboardPos = data.breadboardPos || { x: 80, y: 60 };
  state.breadboardRotation = data.breadboardRotation || 0;
  state.nextId = data.nextId || 1;
  state.selectedId = null;
  state.selectedPin = null;
  if (hooks.renderAll) hooks.renderAll();
  if (hooks.updateProperties) hooks.updateProperties();
  if (hooks.updateSelectionActions) hooks.updateSelectionActions();
}

export function undo(hooks = {}) {
  if (state.historyIndex <= 0) return;
  state.historyIndex--;
  restoreSnapshot(state.history[state.historyIndex], hooks);
  updateHistoryButtons();
}

export function redo(hooks = {}) {
  if (state.historyIndex >= state.history.length - 1) return;
  state.historyIndex++;
  restoreSnapshot(state.history[state.historyIndex], hooks);
  updateHistoryButtons();
}

export function updateHistoryButtons() {
  const undoBtn = document.querySelector('#btn-undo');
  const redoBtn = document.querySelector('#btn-redo');
  if (undoBtn) undoBtn.disabled = state.historyIndex <= 0;
  if (redoBtn) redoBtn.disabled = state.historyIndex >= state.history.length - 1;
}
