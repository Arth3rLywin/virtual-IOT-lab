
import { state } from '../state.js';
import { COMPONENT_DEFS } from '../component-definitions.js';
import { makeEndpointId, getElectricalConnectivity } from './connectivity.js';

const BOARD_TYPES = new Set(['arduino-uno', 'esp32-devkit']);

function getPinDefinition(componentId, pinId) {
  const component = state.components.find(item => item.id === componentId);
  if (!component) return null;

  const definition = COMPONENT_DEFS[component.type];
  return definition?.pins?.find(pin => pin.id === pinId) || null;
}

function getComponent(componentId) {
  return state.components.find(item => item.id === componentId) || null;
}

function getPinCapabilities(endpoint) {
  return getPinDefinition(endpoint.componentId, endpoint.pinId)?.capabilities || [];
}

function isBoardEndpoint(endpoint) {
  const component = getComponent(endpoint.componentId);
  return !!component && BOARD_TYPES.has(component.type);
}

function createIssue(severity, code, message, componentId = null, pinId = null) {
  return {
    severity,
    code,
    message,
    componentId,
    pinId
  };
}

export function validateCircuit() {
  const issues = [];
  const connectivity = getElectricalConnectivity();

  const {
    endpoints,
    nets,
    endpointToNet
  } = connectivity;

  // Build a lookup from net ID to its connected endpoints.
  const netMembers = new Map();

  endpointToNet.forEach((netId, endpointId) => {
    if (!netMembers.has(netId)) {
      netMembers.set(netId, []);
    }

    const endpoint = endpoints.get(endpointId);
    if (endpoint) {
      netMembers.get(netId).push(endpoint);
    }
  });

  const getNetId = (componentId, pinId) => {
    return endpointToNet.get(makeEndpointId(componentId, pinId)) || null;
  };

  const getNetMembers = netId => {
    return netId ? netMembers.get(netId) || [] : [];
  };

  const netHasBoardCapability = (netId, capability) => {
    return getNetMembers(netId).some(endpoint => {
      return isBoardEndpoint(endpoint) &&
        getPinCapabilities(endpoint).includes(capability);
    });
  };

  const netHasCapability = (netId, capability) => {
    return getNetMembers(netId).some(endpoint => {
      return getPinCapabilities(endpoint).includes(capability);
    });
  };

  const netHasBoardPower = netId => {
    return netHasBoardCapability(netId, 'power_5v') ||
      netHasBoardCapability(netId, 'power_3v3');
  };

  const netHasBoardGround = netId => {
    return netHasBoardCapability(netId, 'gnd');
  };

  // 1. Check unconnected pins on non-board components.
  state.components.forEach(component => {
    const definition = COMPONENT_DEFS[component.type];

    if (!definition?.pins?.length || BOARD_TYPES.has(component.type)) {
      return;
    }

    definition.pins.forEach(pin => {
      const netId = getNetId(component.id, pin.id);
      const members = getNetMembers(netId);

      if (members.length < 2) {
        issues.push(createIssue(
          'warning',
          'UNCONNECTED_PIN',
          `${definition.name}: ${pin.label} is not connected.`,
          component.id,
          pin.id
        ));
      }
    });
  });

  // 2. Check power and ground connections for powered modules.
  const poweredSensorTypes = new Set([
    'dht11',
    'soil-moisture',
    'hc-sr04',
    'hc-sr501',
    'ir-obstacle',
    'bmp280'
  ]);

  state.components.forEach(component => {
    if (!poweredSensorTypes.has(component.type)) return;

    const definition = COMPONENT_DEFS[component.type];

    const vccPin = definition.pins.find(pin => pin.id === 'VCC');
    const gndPin = definition.pins.find(pin => pin.id === 'GND');

    if (vccPin) {
      const netId = getNetId(component.id, vccPin.id);

      if (!netHasBoardPower(netId)) {
        issues.push(createIssue(
          'error',
          'MISSING_POWER',
          `${definition.name}: VCC must connect to a board power pin (5V or 3.3V).`,
          component.id,
          vccPin.id
        ));
      }
    }

    if (gndPin) {
      const netId = getNetId(component.id, gndPin.id);

      if (!netHasBoardGround(netId)) {
        issues.push(createIssue(
          'error',
          'MISSING_GROUND',
          `${definition.name}: GND must connect to a board GND pin.`,
          component.id,
          gndPin.id
        ));
      }
    }
  });

  // 3. Detect a direct short between board power and ground.
  netMembers.forEach((members, netId) => {
    if (
      netHasBoardPower(netId) &&
      netHasBoardGround(netId)
    ) {
      issues.push(createIssue(
        'error',
        'POWER_GROUND_SHORT',
        'A board power pin and GND are connected to the same electrical net.'
      ));
    }
  });

  // 4. Check LED polarity and current-limiting resistor.
  const resistors = state.components.filter(
    component => component.type === 'resistor'
  );

  state.components
    .filter(component => component.type === 'led')
    .forEach(led => {
      const anodeNet = getNetId(led.id, 'ANODE');
      const cathodeNet = getNetId(led.id, 'CATHODE');

      const anodeHasGround = netHasBoardGround(anodeNet);
      const cathodeHasPower = netHasBoardPower(cathodeNet);

      if (anodeHasGround && cathodeHasPower) {
        issues.push(createIssue(
          'error',
          'LED_REVERSED',
          'LED polarity appears reversed: ANODE is connected to GND and CATHODE to board power.',
          led.id,
          'ANODE'
        ));
      }

      const hasSeriesResistor = resistors.some(resistor => {
        const pinANet = getNetId(resistor.id, 'PIN_A');
        const pinBNet = getNetId(resistor.id, 'PIN_B');

        if (!pinANet || !pinBNet || pinANet === pinBNet) {
          return false;
        }

        const anodeSide =
          pinANet === anodeNet || pinBNet === anodeNet;

        const cathodeSide =
          pinANet === cathodeNet || pinBNet === cathodeNet;

        if (anodeSide) {
          const otherNet = pinANet === anodeNet ? pinBNet : pinANet;

          if (
            netHasBoardPower(otherNet) ||
            netHasBoardGround(otherNet) ||
            getNetMembers(otherNet).some(isBoardEndpoint)
          ) {
            return true;
          }
        }

        if (cathodeSide) {
          const otherNet = pinANet === cathodeNet ? pinBNet : pinANet;

          if (
            netHasBoardPower(otherNet) ||
            netHasBoardGround(otherNet) ||
            getNetMembers(otherNet).some(isBoardEndpoint)
          ) {
            return true;
          }
        }

        return false;
      });

      if (!hasSeriesResistor) {
        issues.push(createIssue(
          'warning',
          'LED_NO_RESISTOR',
          'LED may need a current-limiting resistor in series to prevent excessive current.',
          led.id
        ));
      }
    });

  // 5. LDR requires a voltage-divider circuit for analog measurement.
  state.components
    .filter(component => component.type === 'ldr')
    .forEach(ldr => {
      const netA = getNetId(ldr.id, 'A');
      const netB = getNetId(ldr.id, 'B');

      const connectedToPower =
        netHasBoardPower(netA) || netHasBoardPower(netB);

      const connectedToGround =
        netHasBoardGround(netA) || netHasBoardGround(netB);

      const hasResistor = resistors.some(resistor => {
        const pinANet = getNetId(resistor.id, 'PIN_A');
        const pinBNet = getNetId(resistor.id, 'PIN_B');

        return (
          (pinANet === netA || pinANet === netB ||
           pinBNet === netA || pinBNet === netB) &&
          pinANet !== pinBNet
        );
      });

      if (!connectedToPower || !connectedToGround || !hasResistor) {
        issues.push(createIssue(
          'warning',
          'LDR_DIVIDER_INCOMPLETE',
          'LDR needs a voltage-divider circuit with a resistor between power and ground, and an analog measurement point.',
          ldr.id
        ));
      }
    });

  return {
    valid: !issues.some(issue => issue.severity === 'error'),
    issues,
    summary: {
      errors: issues.filter(issue => issue.severity === 'error').length,
      warnings: issues.filter(issue => issue.severity === 'warning').length
    }
  };
}
