import { describe, expect, it } from 'vitest';
import { createEnterpriseTopology } from '../enterpriseTemplate';
import {
  computeSimulationSnapshot,
  simulatePacketTransmission,
  validateTopology,
} from '../ospfEngine';

describe('NetSynapse OSPF Simulation Engine', () => {
  it('initializes valid 4-department enterprise topology with zero errors', () => {
    const topo = createEnterpriseTopology();
    expect(topo.departments).toHaveLength(4);
    expect(topo.devices.length).toBeGreaterThanOrEqual(16);
    const issues = validateTopology(topo);
    expect(issues.filter((i) => i.severity === 'error')).toHaveLength(0);
  });

  it('establishes Full OSPF adjacencies and 4 Router-LSAs in LSDB', () => {
    const topo = createEnterpriseTopology();
    const snap = computeSimulationSnapshot(topo);
    expect(snap.lsdb).toHaveLength(4);
    expect(snap.neighborsByRouter['r-hr']).toHaveLength(3);
    expect(snap.neighborsByRouter['r-hr'].every((n) => n.state === 'Full')).toBe(true);
  });

  it('computes shortest path HR -> Finance via R-IT (cost 10+10+1 = 21) instead of direct (cost 25)', () => {
    const topo = createEnterpriseTopology();
    const snap = computeSimulationSnapshot(topo);
    const hrTable = snap.routingTablesByRouter['r-hr'];
    const finRoute = hrTable.find((r) => r.destinationSubnet === '10.10.3.0/24');
    expect(finRoute).toBeDefined();
    expect(finRoute!.nextHopDeviceId).toBe('r-it');
    expect(finRoute!.pathDeviceIds).toEqual(['r-hr', 'r-it', 'r-fin']);
    expect(finRoute!.cost).toBe(21);
  });

  it('reroutes HR -> Finance via direct link when R-IT <-> R-FIN fails', () => {
    const topo = createEnterpriseTopology();
    const failed = new Set<string>(['l-it-fin']);
    const snap = computeSimulationSnapshot(topo, failed);
    const hrTable = snap.routingTablesByRouter['r-hr'];
    const finRoute = hrTable.find((r) => r.destinationSubnet === '10.10.3.0/24');
    expect(finRoute).toBeDefined();
    expect(finRoute!.nextHopDeviceId).toBe('r-fin');
    expect(finRoute!.pathDeviceIds).toEqual(['r-hr', 'r-fin']);
    expect(finRoute!.cost).toBe(26);
  });

  it('delivers packet from HR-PC-1 to FIN-ERP across LANs and OSPF backbone', () => {
    const topo = createEnterpriseTopology();
    const snap = computeSimulationSnapshot(topo);
    const result = simulatePacketTransmission(topo, snap, 'pc-hr', 'srv-fin');
    expect(result.delivered).toBe(true);
    expect(result.pathDeviceIds).toEqual([
      'pc-hr',
      'sw-hr',
      'r-hr',
      'r-it',
      'r-fin',
      'sw-fin',
      'srv-fin',
    ]);
  });

  it('reports unreachable when Finance LAN uplink fails', () => {
    const topo = createEnterpriseTopology();
    const failed = new Set<string>(['l-fin-sw']);
    const snap = computeSimulationSnapshot(topo, failed);
    const result = simulatePacketTransmission(topo, snap, 'pc-hr', 'srv-fin', failed);
    expect(result.delivered).toBe(false);
    expect(result.reason.toLowerCase()).toContain('unreachable');
  });
});
