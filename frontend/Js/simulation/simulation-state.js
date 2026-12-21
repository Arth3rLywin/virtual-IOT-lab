
/**
 * Virtual IoT Lab
 * Central state for electrical simulation.
 */

export const simulationState = {
  running: false,

  // Digital output states, keyed by component ID and pin ID.
  // Example: "arduino-1:D8" => 1
  digitalOutputs: new Map(),

  // Calculated electrical results.
  netVoltages: new Map(),
  componentCurrents: new Map(),

  // LED results keyed by component ID.
  ledResults: new Map(),

  // Last solver result.
  lastResult: null
};

export function setDigitalOutput(componentId, pinId, value) {
  simulationState.digitalOutputs.set(
    `${componentId}:${pinId}`,
    value ? 1 : 0
  );
}

export function getDigitalOutput(componentId, pinId) {
  return simulationState.digitalOutputs.get(
    `${componentId}:${pinId}`
  ) ?? 0;
}

export function clearSimulationResults() {
  simulationState.netVoltages.clear();
  simulationState.componentCurrents.clear();
  simulationState.ledResults.clear();
  simulationState.lastResult = null;
}

export function resetSimulationState() {
  simulationState.running = false;
  simulationState.digitalOutputs.clear();
  clearSimulationResults();
}
