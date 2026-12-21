
/**
 * Virtual IoT Lab
 * Main electrical simulation engine.
 */

import { getElectricalConnectivity } from '../circuit/connectivity.js';
import { buildCircuitModel } from './elements.js';
import { solveCircuit } from './solver.js';
import {
  simulationState,
  clearSimulationResults
} from './simulation-state.js';

export function runElectricalSimulation() {
  try {
    clearSimulationResults();

    // 1. Determine electrical connections.
    const connectivity = getElectricalConnectivity();

    // 2. Convert editor components into electrical elements.
    const circuit = buildCircuitModel(connectivity);

    // 3. Solve the electrical circuit.
    const result = solveCircuit(circuit);

    // 4. Store calculated node voltages.
    simulationState.netVoltages = result.voltages;

    // 5. Store resistor currents.
    circuit.resistors.forEach(resistor => {
      const va = result.voltages.get(resistor.a) ?? 0;
      const vb = result.voltages.get(resistor.b) ?? 0;

      const current = (va - vb) / resistor.resistance;

      simulationState.componentCurrents.set(
        resistor.id,
        current
      );
    });

    // 6. Store LED currents and operating states.
    result.diodeResults.forEach((ledResult, ledId) => {
      simulationState.ledResults.set(ledId, ledResult);

      simulationState.componentCurrents.set(
        ledId,
        ledResult.current
      );
    });

    simulationState.lastResult = result;
    simulationState.running = true;

    return {
      success: true,
      circuit,
      result
    };

  } catch (error) {
    clearSimulationResults();
    simulationState.running = false;

    return {
      success: false,
      error: error.message
    };
  }
}

export function stopElectricalSimulation() {
  simulationState.running = false;
}

export function resetElectricalSimulation() {
  stopElectricalSimulation();
  clearSimulationResults();
}
