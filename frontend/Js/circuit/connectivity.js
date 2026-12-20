
import { state } from '../state.js';
import { COMPONENT_DEFS } from '../component-definitions.js';
import { getBreadboardHoles } from './breadboard.js';

export function makeEndpointId(componentId, pinId) {
  return JSON.stringify([String(componentId), String(pinId)]);
}

export function getElectricalConnectivity() {
  const parent = new Map();
  const rank = new Map();
  const endpoints = new Map();

  const add = id => {
    if (!parent.has(id)) {
      parent.set(id, id);
      rank.set(id, 0);
    }
  };
  const find = id => {
    if (!parent.has(id)) return null;
    const cur = parent.get(id);
    if (cur !== id) parent.set(id, find(cur));
    return parent.get(id);
  };
  const union = (a, b) => {
    const ra = find(a);
    const rb = find(b);
    if (!ra || !rb || ra === rb) return;
    if (rank.get(ra) < rank.get(rb)) parent.set(ra, rb);
    else if (rank.get(ra) > rank.get(rb)) parent.set(rb, ra);
    else { parent.set(rb, ra); rank.set(ra, rank.get(ra) + 1); }
  };
  const registerEndpoint = (componentId, pinId, type = 'component') => {
    const id = makeEndpointId(componentId, pinId);
    add(id);
    endpoints.set(id, { id, componentId, pinId, type });
    return id;
  };

  state.components.forEach(comp => {
    const def = COMPONENT_DEFS[comp.type];
    if (!def || !Array.isArray(def.pins)) return;
    def.pins.forEach(pin => registerEndpoint(comp.id, pin.id));
  });

  if (state.hasBreadboard) {
    const holesByNode = new Map();
    getBreadboardHoles().forEach(hole => {
      const id = registerEndpoint('breadboard', hole.id, 'breadboard');
      if (!holesByNode.has(hole.nodeId)) holesByNode.set(hole.nodeId, []);
      holesByNode.get(hole.nodeId).push(id);
    });
    holesByNode.forEach(group => {
      for (let i = 1; i < group.length; i++) union(group[0], group[i]);
    });
  }

  const connectedWireIds = [];
  state.wires.forEach(wire => {
    const s = wire.startAttach;
    const e = wire.endAttach;
    if (!s || !e) return;
    const sid = makeEndpointId(s.componentId, s.pinId);
    const eid = makeEndpointId(e.componentId, e.pinId);
    if (!endpoints.has(sid) || !endpoints.has(eid)) return;
    union(sid, eid);
    connectedWireIds.push(wire.id);
  });

  const activeInsertions = [];
  if (state.hasBreadboard && Array.isArray(state.insertions)) {
    state.insertions.forEach(ins => {
      if (!ins || !ins.componentId || !ins.pinId || !ins.holeId) return;
      const pinId = makeEndpointId(ins.componentId, ins.pinId);
      const holeId = makeEndpointId('breadboard', ins.holeId);
      if (!endpoints.has(pinId) || !endpoints.has(holeId)) return;
      union(pinId, holeId);
      activeInsertions.push(ins);
    });
  }

  const nets = new Map();
  endpoints.forEach((ep, id) => {
    const root = find(id);
    if (!nets.has(root)) nets.set(root, []);
    nets.get(root).push(ep);
  });

  const endpointToNet = new Map();
  let netNumber = 1;

  nets.forEach(members => {
    const netId = `NET-${netNumber++}`;

    members.forEach(ep => {
      endpointToNet.set(ep.id, netId);
    });
  });

  return { endpoints, nets, endpointToNet, connectedWireIds, activeInsertions };
}
