
/**
 * Virtual IoT Lab
 * Converts editor components and connectivity into an
 * electrical model understood by solver.js.
 */

import { state } from '../state.js';
import { COMPONENT_DEFS } from '../component-definitions.js';
import { simulationState } from './simulation-state.js';
import { makeEndpointId } from '../circuit/connectivity.js';

const BOARD_TYPES = new Set([
  'arduino-uno',
  'esp32-devkit'
]);

function getNetId(connectivity, componentId, pinId) {
  return connectivity.endpointToNet.get(
    makeEndpointId(componentId, pinId)
  ) || null;
}

function getBoardVoltage(boardType) {
  return boardType === 'esp32-devkit' ? 3.3 : 5;
}

export function buildCircuitModel(connectivity) {
  const nodeIds = [
    ...new Set(connectivity.endpointToNet.values())
  ];

  const resistors = [];
  const diodes = [];
  const voltageSources = [];

  const boards = state.components.filter(component =>
    BOARD_TYPES.has(component.type)
  );

  if (boards.length === 0) {
    throw new Error('No Arduino or ESP32 board found.');
  }

  // Establish a common ground reference.
  let ground = null;

  for (const board of boards) {
    const definition = COMPONENT_DEFS[board.type];

    const groundPins = (definition?.pins || []).filter(pin =>
      pin.capabilities?.includes('gnd')
    );

    for (const pin of groundPins) {
      const netId = getNetId(connectivity, board.id, pin.id);

      if (!netId) continue;

      if (!ground) {
        ground = netId;
      }
    }
  }

  if (!ground) {
    throw new Error('No board GND pin is available.');
  }

  // Prevent duplicate or conflicting ideal voltage sources.
  const sourceVoltageByNet = new Map();

  function addVoltageSource(source) {
    const { positive, negative, voltage } = source;

    if (!positive || !negative || !Number.isFinite(voltage)) {
      throw new Error(`Invalid voltage source: ${source.id}`);
    }

    if (positive === negative) {
      if (Math.abs(voltage) > 1e-9) {
        throw new Error(
          `Short circuit: ${source.id} connects ${voltage}V directly to GND.`
        );
      }
      return;
    }

    // All sources in this model are referenced to the common ground.
    if (negative !== ground) {
      throw new Error(`Invalid ground reference for ${source.id}.`);
    }

    const existingVoltage = sourceVoltageByNet.get(positive);

    if (existingVoltage !== undefined) {
      if (Math.abs(existingVoltage - voltage) > 1e-9) {
        throw new Error(
          `Conflicting voltage sources on the same net: ` +
          `${existingVoltage}V and ${voltage}V.`
        );
      }

      // An identical source already exists. Do not add it twice.
      return;
    }

    sourceVoltageByNet.set(positive, voltage);
    voltageSources.push(source);
  }

  // Tie all board GND pins to the common ground.
  for (const board of boards) {
    const definition = COMPONENT_DEFS[board.type];

    for (const pin of definition?.pins || []) {
      if (!pin.capabilities?.includes('gnd')) continue;

      const netId = getNetId(connectivity, board.id, pin.id);

      if (!netId || netId === ground) continue;

      addVoltageSource({
        id: `${board.id}-${pin.id}-ground`,
        positive: netId,
        negative: ground,
        voltage: 0
      });
    }
  }

  // Convert resistors and LEDs into electrical elements.
  for (const component of state.components) {
    if (component.type === 'resistor') {
      const a = getNetId(connectivity, component.id, 'PIN_A');
      const b = getNetId(connectivity, component.id, 'PIN_B');

      if (!a || !b) continue;

      const resistance = Number(component.resistance ?? 220);

      if (!Number.isFinite(resistance) || resistance <= 0) {
        throw new Error(
          `Resistor ${component.name || component.id} has an invalid resistance.`
        );
      }

      resistors.push({
        id: component.id,
        a,
        b,
        resistance
      });
    }

    if (component.type === 'led') {
      const anode = getNetId(connectivity, component.id, 'ANODE');
      const cathode = getNetId(connectivity, component.id, 'CATHODE');

      if (!anode || !cathode) continue;

      if (anode === cathode) {
        throw new Error(
          `LED ${component.name || component.id} has its terminals shorted together.`
        );
      }

      const forwardVoltage = Number(component.forwardVoltage ?? 2);

      if (!Number.isFinite(forwardVoltage) || forwardVoltage <= 0) {
        throw new Error(
          `LED ${component.name || component.id} has an invalid forward voltage.`
        );
      }

      diodes.push({
        id: component.id,
        anode,
        cathode,
        forwardVoltage,
        onResistance: 1
      });
    }
  }

  // Model board power rails and explicitly configured digital outputs.
  for (const board of boards) {
    const definition = COMPONENT_DEFS[board.type];
    const boardVoltage = getBoardVoltage(board.type);

    for (const pin of definition?.pins || []) {
      const netId = getNetId(connectivity, board.id, pin.id);

      if (!netId) continue;

      if (pin.capabilities?.includes('power_5v')) {
        addVoltageSource({
          id: `${board.id}-${pin.id}-supply`,
          positive: netId,
          negative: ground,
          voltage: 5
        });
      }

      if (pin.capabilities?.includes('power_3v3')) {
        addVoltageSource({
          id: `${board.id}-${pin.id}-supply`,
          positive: netId,
          negative: ground,
          voltage: 3.3
        });
      }

      if (pin.capabilities?.includes('digital')) {
        const outputKey = `${board.id}:${pin.id}`;

        if (!simulationState.digitalOutputs.has(outputKey)) {
          continue;
        }

        const outputValue =
          simulationState.digitalOutputs.get(outputKey);

        addVoltageSource({
          id: `${board.id}-${pin.id}-output`,
          positive: netId,
          negative: ground,
          voltage: outputValue ? boardVoltage : 0
        });
      }
    }
  }

  return {
    nodeIds,
    ground,
    resistors,
    diodes,
    voltageSources
  };
}
