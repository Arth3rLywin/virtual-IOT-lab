
import { solveCircuit } from './solver.js';

const result = solveCircuit({
  nodeIds: ['GND', 'POWER', 'LED_CATHODE', 'FLOATING'],
  ground: 'GND',

  voltageSources: [
    {
      id: 'arduino-d8',
      positive: 'POWER',
      negative: 'GND',
      voltage: 5
    }
  ],

  resistors: [{
    id: 'R1',
    a: 'FLOATING',
    b: 'GND',
    resistance: 220
}],

 diodes: [{
  id: 'LED1',
  anode: 'POWER',
  cathode: 'LED_CATHODE',
  forwardVoltage: 2,
  onResistance: 1
}]
});

console.log('Node voltages:', Object.fromEntries(result.voltages));
console.log('LED result:', result.diodeResults.get('LED1'));
