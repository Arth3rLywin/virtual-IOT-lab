
/**
 * Virtual IoT Lab
 * DC electrical solver using Modified Nodal Analysis (MNA).
 *
 * Supports:
 * - Resistors
 * - Ideal DC voltage sources
 * - LEDs / diodes using a piecewise-linear model
 */

const GMIN = 1e-9;
const MAX_ITERATIONS = 30;
const DIODE_TOLERANCE = 1e-7;
const PIVOT_TOLERANCE = 1e-14;

// ============================================
// Validation
// ============================================

function validateCircuit({
  nodeIds,
  ground,
  resistors,
  voltageSources,
  diodes
}) {
  if (!Array.isArray(nodeIds) || nodeIds.length === 0) {
    throw new Error('Circuit must contain at least one node.');
  }

  if (!ground || !nodeIds.includes(ground)) {
    throw new Error('A valid ground node is required.');
  }

  const nodes = new Set(nodeIds);

  if (nodes.size !== nodeIds.length) {
    throw new Error('Circuit contains duplicate node IDs.');
  }

  if (nodeIds.some(id => typeof id !== 'string' || !id.trim())) {
    throw new Error('Circuit contains an invalid node ID.');
  }

  const elementIds = new Set();

  function registerId(element) {
    if (!element.id || typeof element.id !== 'string') {
      throw new Error('Every electrical element must have an ID.');
    }

    if (elementIds.has(element.id)) {
      throw new Error(`Duplicate electrical element ID: ${element.id}`);
    }

    elementIds.add(element.id);
  }

  function requireNode(nodeId, elementId) {
    if (!nodeId || !nodes.has(nodeId)) {
      throw new Error(
        `Element ${elementId} references an unknown node.`
      );
    }
  }

  resistors.forEach(resistor => {
    registerId(resistor);
    requireNode(resistor.a, resistor.id);
    requireNode(resistor.b, resistor.id);

    const resistance = Number(resistor.resistance);

    if (!Number.isFinite(resistance) || resistance <= 0) {
      throw new Error(`Invalid resistance: ${resistor.id}`);
    }
  });

  voltageSources.forEach(source => {
    registerId(source);
    requireNode(source.positive, source.id);
    requireNode(source.negative, source.id);

    if (!Number.isFinite(Number(source.voltage))) {
      throw new Error(`Invalid voltage: ${source.id}`);
    }

    if (
      source.positive === source.negative &&
      Math.abs(Number(source.voltage)) > DIODE_TOLERANCE
    ) {
      throw new Error(
        `Voltage source ${source.id} is shorted across the same node.`
      );
    }
  });

  diodes.forEach(diode => {
    registerId(diode);
    requireNode(diode.anode, diode.id);
    requireNode(diode.cathode, diode.id);

    if (diode.anode === diode.cathode) {
      throw new Error(`Diode ${diode.id} has shorted terminals.`);
    }

    const vf = Number(diode.forwardVoltage);
    const ron = Number(diode.onResistance);

    if (!Number.isFinite(vf) || vf <= 0) {
      throw new Error(`Invalid forward voltage: ${diode.id}`);
    }

    if (!Number.isFinite(ron) || ron <= 0) {
      throw new Error(`Invalid diode resistance: ${diode.id}`);
    }
  });
}

// ============================================
// Matrix helpers
// ============================================

function addConductance(matrix, a, b, conductance) {
  if (a !== null) matrix[a][a] += conductance;
  if (b !== null) matrix[b][b] += conductance;

  if (a !== null && b !== null) {
    matrix[a][b] -= conductance;
    matrix[b][a] -= conductance;
  }
}

function addCurrentSource(rhs, positive, negative, current) {
  if (positive !== null) rhs[positive] += current;
  if (negative !== null) rhs[negative] -= current;
}

function gaussianSolve(matrix, rhs) {
  const n = rhs.length;
  const A = matrix.map((row, i) => [...row, rhs[i]]);

  for (let col = 0; col < n; col++) {
    let pivot = col;

    for (let row = col + 1; row < n; row++) {
      if (Math.abs(A[row][col]) > Math.abs(A[pivot][col])) {
        pivot = row;
      }
    }

    if (Math.abs(A[pivot][col]) < PIVOT_TOLERANCE) {
      throw new Error(
        'Circuit matrix is singular. Check for conflicting voltage sources or invalid connections.'
      );
    }

    [A[col], A[pivot]] = [A[pivot], A[col]];

    const divisor = A[col][col];

    for (let j = col; j <= n; j++) {
      A[col][j] /= divisor;
    }

    for (let row = 0; row < n; row++) {
      if (row === col) continue;

      const factor = A[row][col];

      if (factor === 0) continue;

      for (let j = col; j <= n; j++) {
        A[row][j] -= factor * A[col][j];
      }
    }
  }

  const solution = A.map(row => row[n]);

  if (solution.some(value => !Number.isFinite(value))) {
    throw new Error('Solver produced invalid numerical results.');
  }

  return solution;
}

// ============================================
// Linear circuit solver
// ============================================

function solveLinearCircuit({
  nodeIds,
  ground,
  resistors,
  voltageSources,
  diodes,
  diodeStates
}) {
  const nodes = nodeIds.filter(id => id !== ground);
  const nodeIndex = new Map(nodes.map((id, i) => [id, i]));

  const nodeCount = nodes.length;
  const size = nodeCount + voltageSources.length;

  const matrix = Array.from(
    { length: size },
    () => Array(size).fill(0)
  );

  const rhs = Array(size).fill(0);

  const indexOf = id =>
    nodeIndex.has(id) ? nodeIndex.get(id) : null;

  // Small leakage conductance stabilizes floating nodes.
  // This is numerical stabilization, not a physical wire.
  nodes.forEach((_, i) => {
    matrix[i][i] += GMIN;
  });

  // Resistors.
  resistors.forEach(resistor => {
    addConductance(
      matrix,
      indexOf(resistor.a),
      indexOf(resistor.b),
      1 / Number(resistor.resistance)
    );
  });

  // Forward-biased diodes.
  diodes.forEach(diode => {
    if (!diodeStates.get(diode.id)) return;

    const ron = Number(diode.onResistance);
    const conductance = 1 / ron;

    const a = indexOf(diode.anode);
    const k = indexOf(diode.cathode);
    const vf = Number(diode.forwardVoltage);

    addConductance(matrix, a, k, conductance);
    addCurrentSource(rhs, a, k, conductance * vf);
  });

  // Ideal voltage sources using MNA.
  voltageSources.forEach((source, i) => {
    const sourceIndex = nodeCount + i;
    const positive = indexOf(source.positive);
    const negative = indexOf(source.negative);

    if (positive !== null) {
      matrix[positive][sourceIndex] += 1;
      matrix[sourceIndex][positive] += 1;
    }

    if (negative !== null) {
      matrix[negative][sourceIndex] -= 1;
      matrix[sourceIndex][negative] -= 1;
    }

    rhs[sourceIndex] = Number(source.voltage);
  });

  const solution = size > 0
    ? gaussianSolve(matrix, rhs)
    : [];

  const voltages = new Map([[ground, 0]]);

  nodes.forEach((id, i) => {
    voltages.set(id, solution[i]);
  });

  const sourceCurrents = new Map();

  voltageSources.forEach((source, i) => {
    sourceCurrents.set(
      source.id,
      solution[nodeCount + i]
    );
  });

  const diodeCurrents = new Map();

  diodes.forEach(diode => {
    if (!diodeStates.get(diode.id)) {
      diodeCurrents.set(diode.id, 0);
      return;
    }

    const va = voltages.get(diode.anode) ?? 0;
    const vk = voltages.get(diode.cathode) ?? 0;

    diodeCurrents.set(
      diode.id,
      (va - vk - Number(diode.forwardVoltage)) /
      Number(diode.onResistance)
    );
  });

  return { voltages, sourceCurrents, diodeCurrents };
}

// ============================================
// Public solver
// ============================================

export function solveCircuit(circuit) {
  const {
    nodeIds = [],
    ground,
    resistors = [],
    voltageSources = [],
    diodes = []
  } = circuit || {};

  validateCircuit({
    nodeIds,
    ground,
    resistors,
    voltageSources,
    diodes
  });

  const diodeStates = new Map(
    diodes.map(diode => [diode.id, false])
  );

  const visitedStates = new Set();
  let result;
  let iterations = 0;
  let converged = false;

  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
    iterations++;

    result = solveLinearCircuit({
      nodeIds,
      ground,
      resistors,
      voltageSources,
      diodes,
      diodeStates
    });

    let changed = false;

    diodes.forEach(diode => {
      const va = result.voltages.get(diode.anode) ?? 0;
      const vk = result.voltages.get(diode.cathode) ?? 0;
      const voltage = va - vk;

      const currentlyOn = diodeStates.get(diode.id);
      const ron = Number(diode.onResistance);
      const vf = Number(diode.forwardVoltage);

      const current = (voltage - vf) / ron;

      const shouldBeOn = currentlyOn
        ? current > -DIODE_TOLERANCE
        : voltage > vf + DIODE_TOLERANCE;

      if (shouldBeOn !== currentlyOn) {
        diodeStates.set(diode.id, shouldBeOn);
        changed = true;
      }
    });

    if (!changed) {
      converged = true;
      break;
    }

    const signature = diodes
      .map(diode => diodeStates.get(diode.id) ? '1' : '0')
      .join('');

    if (visitedStates.has(signature)) {
      throw new Error(
        'Diode states are oscillating. The circuit did not converge.'
      );
    }

    visitedStates.add(signature);
  }

  if (!converged) {
    throw new Error(
      `Circuit solver did not converge after ${MAX_ITERATIONS} iterations.`
    );
  }

  // Solve once more using the final diode states.
  result = solveLinearCircuit({
    nodeIds,
    ground,
    resistors,
    voltageSources,
    diodes,
    diodeStates
  });

  const diodeResults = new Map();

  diodes.forEach(diode => {
    const current = result.diodeCurrents.get(diode.id) ?? 0;

    diodeResults.set(diode.id, {
      on: diodeStates.get(diode.id) &&
          current > DIODE_TOLERANCE,

      current: Math.max(0, current),

      voltage:
        (result.voltages.get(diode.anode) ?? 0) -
        (result.voltages.get(diode.cathode) ?? 0)
    });
  });

  return {
    success: true,
    voltages: result.voltages,
    sourceCurrents: result.sourceCurrents,
    diodeResults,
    iterations
  };
}
