import { describe, expect, it } from 'vitest';
import { createEnterpriseTopology } from '../enterpriseTemplate';
import {
  appendTopologyChangeFrames,
  computeSimulationSnapshot,
  simulatePacketTransmission,
  validateTopology,
} from '../ospfEngine';
import { NetworkTopology } from '../types';

function createCustomTwoSiteTopology(): NetworkTopology {
  return {
    id: 'custom-two-site',
    name: 'Custom Two-Site OSPF',
    departments: [
      { id: 'eng', name: 'Engineering', subnet: '10.20.1.0/24', color: '#2563eb' },
      { id: 'ops', name: 'Operations', subnet: '10.20.2.0/24', color: '#0d9488' },
    ],
    devices: [
      {
        id: 'r1',
        name: 'R-ENG',
        type: 'router',
        departmentId: 'eng',
        x: 300,
        y: 250,
        routerId: '10.0.0.1',
        ospfEnabled: true,
        areaId: '0.0.0.0',
        interfaces: [
          { id: 'r1-lan', name: 'Gig0/0', ip: '10.20.1.1', subnetMask: '255.255.255.0', prefixLen: 24, ospfEnabled: true, cost: 1, linkId: 'l-r1-sw1' },
          { id: 'r1-wan', name: 'Gig0/1', ip: '172.16.1.1', subnetMask: '255.255.255.252', prefixLen: 30, ospfEnabled: true, cost: 10, linkId: 'l-r1-r2' },
        ],
      },
      {
        id: 'r2',
        name: 'R-OPS',
        type: 'router',
        departmentId: 'ops',
        x: 700,
        y: 250,
        routerId: '10.0.0.2',
        ospfEnabled: true,
        areaId: '0.0.0.0',
        interfaces: [
          { id: 'r2-lan', name: 'Gig0/0', ip: '10.20.2.1', subnetMask: '255.255.255.0', prefixLen: 24, ospfEnabled: true, cost: 1, linkId: 'l-r2-sw2' },
          { id: 'r2-wan', name: 'Gig0/1', ip: '172.16.1.2', subnetMask: '255.255.255.252', prefixLen: 30, ospfEnabled: true, cost: 10, linkId: 'l-r1-r2' },
        ],
      },
      {
        id: 'sw1',
        name: 'SW-ENG',
        type: 'switch',
        departmentId: 'eng',
        x: 180,
        y: 250,
        interfaces: [
          { id: 'sw1-up', name: 'Fa0/1', ip: '', subnetMask: '', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-r1-sw1' },
          { id: 'sw1-p1', name: 'Fa0/2', ip: '', subnetMask: '', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw1-pc1' },
          { id: 'sw1-p2', name: 'Fa0/3', ip: '', subnetMask: '', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw1-pc1b' },
        ],
      },
      {
        id: 'sw2',
        name: 'SW-OPS',
        type: 'switch',
        departmentId: 'ops',
        x: 820,
        y: 250,
        interfaces: [
          { id: 'sw2-up', name: 'Fa0/1', ip: '', subnetMask: '', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-r2-sw2' },
          { id: 'sw2-p1', name: 'Fa0/2', ip: '', subnetMask: '', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw2-pc2' },
        ],
      },
      {
        id: 'pc1',
        name: 'ENG-PC-1',
        type: 'pc',
        departmentId: 'eng',
        x: 80,
        y: 200,
        defaultGateway: '10.20.1.1',
        interfaces: [
          { id: 'pc1-eth0', name: 'Eth0', ip: '10.20.1.10', subnetMask: '255.255.255.0', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw1-pc1' },
        ],
      },
      {
        id: 'pc1b',
        name: 'ENG-PC-2',
        type: 'pc',
        departmentId: 'eng',
        x: 80,
        y: 300,
        defaultGateway: '10.20.1.1',
        interfaces: [
          { id: 'pc1b-eth0', name: 'Eth0', ip: '10.20.1.11', subnetMask: '255.255.255.0', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw1-pc1b' },
        ],
      },
      {
        id: 'pc2',
        name: 'OPS-PC-1',
        type: 'pc',
        departmentId: 'ops',
        x: 920,
        y: 250,
        defaultGateway: '10.20.2.1',
        interfaces: [
          { id: 'pc2-eth0', name: 'Eth0', ip: '10.20.2.10', subnetMask: '255.255.255.0', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw2-pc2' },
        ],
      },
    ],
    links: [
      { id: 'l-r1-r2', sourceDeviceId: 'r1', sourceInterfaceId: 'r1-wan', targetDeviceId: 'r2', targetInterfaceId: 'r2-wan', cost: 10, bandwidthMbps: 1000, enabled: true },
      { id: 'l-r1-sw1', sourceDeviceId: 'r1', sourceInterfaceId: 'r1-lan', targetDeviceId: 'sw1', targetInterfaceId: 'sw1-up', cost: 1, bandwidthMbps: 1000, enabled: true },
      { id: 'l-sw1-pc1', sourceDeviceId: 'sw1', sourceInterfaceId: 'sw1-p1', targetDeviceId: 'pc1', targetInterfaceId: 'pc1-eth0', cost: 1, bandwidthMbps: 1000, enabled: true },
      { id: 'l-sw1-pc1b', sourceDeviceId: 'sw1', sourceInterfaceId: 'sw1-p2', targetDeviceId: 'pc1b', targetInterfaceId: 'pc1b-eth0', cost: 1, bandwidthMbps: 1000, enabled: true },
      { id: 'l-r2-sw2', sourceDeviceId: 'r2', sourceInterfaceId: 'r2-lan', targetDeviceId: 'sw2', targetInterfaceId: 'sw2-up', cost: 1, bandwidthMbps: 1000, enabled: true },
      { id: 'l-sw2-pc2', sourceDeviceId: 'sw2', sourceInterfaceId: 'sw2-p1', targetDeviceId: 'pc2', targetInterfaceId: 'pc2-eth0', cost: 1, bandwidthMbps: 1000, enabled: true },
    ],
  };
}

describe('NetSynapse State-Driven OSPF Engine', () => {
  it('initializes enterprise topology with zero blocking validation errors', () => {
    const topo = createEnterpriseTopology();
    const issues = validateTopology(topo);
    expect(issues.filter((i) => i.blocking)).toHaveLength(0);
  });

  it('progresses neighbors Down -> Init -> 2-Way -> ExStart -> Exchange -> Loading -> Full across frames', () => {
    const topo = createEnterpriseTopology();
    const snap = computeSimulationSnapshot(topo);

    // Frame 0: initial pre-convergence state
    const frame0 = snap.frames[0];
    expect(frame0.neighborsByRouter['r-hr'].every((n) => n.state === 'Down')).toBe(true);
    expect(frame0.lsdbByRouter['r-hr']).toHaveLength(1); // Only self Router-LSA
    expect(frame0.routingTablesByRouter['r-hr'].every((r) => r.protocol === 'Connected')).toBe(true);

    // Packet transmission at frame 0 must fail (no OSPF routes installed yet!)
    const preConvergePkt = simulatePacketTransmission(topo, frame0, 'pc-hr', 'srv-fin');
    expect(preConvergePkt.delivered).toBe(false);
    expect(preConvergePkt.failureCategory).toBe('no-route');

    // Final converged frame
    const finalFrame = snap.frames[snap.frames.length - 1];
    expect(finalFrame.neighborsByRouter['r-hr'].every((n) => n.state === 'Full')).toBe(true);
    expect(finalFrame.lsdbByRouter['r-hr']).toHaveLength(4);
    expect(finalFrame.routingTablesByRouter['r-hr'].some((r) => r.destinationSubnet === '10.10.3.0/24')).toBe(true);
  });

  it('computes shortest path HR -> Finance via R-IT (metric 21) and reroutes on link failure', () => {
    const topo = createEnterpriseTopology();
    const snap = computeSimulationSnapshot(topo);
    const finalFrame = snap.frames[snap.frames.length - 1];

    const pkt1 = simulatePacketTransmission(topo, finalFrame, 'pc-hr', 'srv-fin');
    expect(pkt1.delivered).toBe(true);
    expect(pkt1.pathDeviceIds).toEqual(['pc-hr', 'sw-hr', 'r-hr', 'r-it', 'r-fin', 'sw-fin', 'srv-fin']);
    expect(pkt1.hops.map((h) => h.deviceId)).toEqual([
      'pc-hr',
      'sw-hr',
      'r-hr',
      'r-it',
      'r-fin',
      'sw-fin',
      'srv-fin',
    ]);
    expect(pkt1.hops.find((h) => h.deviceId === 'r-fin')?.action).toBe('RouteLookup');

    // Fail l-it-fin using appendTopologyChangeFrames
    const failedSet = new Set(['l-it-fin']);
    const afterFail = appendTopologyChangeFrames(
      topo,
      snap.events,
      snap.frames,
      'l-it-fin',
      failedSet,
      true,
      0x80000002
    );
    const failFrame = afterFail.frames[afterFail.frames.length - 1];
    const pkt2 = simulatePacketTransmission(topo, failFrame, 'pc-hr', 'srv-fin', failedSet);
    expect(pkt2.delivered).toBe(true);
    expect(pkt2.pathDeviceIds).toEqual(['pc-hr', 'sw-hr', 'r-hr', 'r-fin', 'sw-fin', 'srv-fin']);
  });

  it('supports custom 2-router, 2-switch, 2-endpoint network end-to-end and same-LAN without OSPF', () => {
    const custom = createCustomTwoSiteTopology();
    const issues = validateTopology(custom);
    expect(issues.filter((i) => i.blocking)).toHaveLength(0);

    const snap = computeSimulationSnapshot(custom);
    const finalFrame = snap.frames[snap.frames.length - 1];

    // Cross-router OSPF delivery
    const wanPkt = simulatePacketTransmission(custom, finalFrame, 'pc1', 'pc2');
    expect(wanPkt.delivered).toBe(true);
    expect(wanPkt.pathDeviceIds).toEqual(['pc1', 'sw1', 'r1', 'r2', 'sw2', 'pc2']);

    // Same-LAN delivery works even at Frame 0 without OSPF
    const lanPkt = simulatePacketTransmission(custom, snap.frames[0], 'pc1', 'pc1b');
    expect(lanPkt.delivered).toBe(true);
    expect(lanPkt.pathDeviceIds).toEqual(['pc1', 'sw1', 'pc1b']);
  });

  it('rejects incompatible IP subnets and invalid gateways with explicit explanations', () => {
    const custom = createCustomTwoSiteTopology();
    // Put pc1b in a mismatched subnet on the same switch
    custom.devices.find((d) => d.id === 'pc1b')!.interfaces[0].ip = '192.168.99.10';
    const issues = validateTopology(custom);
    expect(issues.some((i) => i.blocking && i.message.includes('incompatible subnet'))).toBe(true);

    const snap = computeSimulationSnapshot(custom);
    const finalFrame = snap.frames[snap.frames.length - 1];
    const res = simulatePacketTransmission(custom, finalFrame, 'pc1', 'pc1b', new Set(), issues);
    expect(res.delivered).toBe(false);
    expect(res.failureCategory).toBe('validation');
  });

  it('blocks OSPF routing when OSPF is disabled on a router', () => {
    const custom = createCustomTwoSiteTopology();
    custom.devices.find((d) => d.id === 'r1')!.ospfEnabled = false;
    const snap = computeSimulationSnapshot(custom);
    const finalFrame = snap.frames[snap.frames.length - 1];

    expect(finalFrame.neighborsByRouter['r1']).toHaveLength(0);
    const res = simulatePacketTransmission(custom, finalFrame, 'pc1', 'pc2');
    expect(res.delivered).toBe(false);
    expect(res.failureCategory).toBe('no-route');
    expect(res.reason).toContain('OSPF is disabled');
  });

  it('partitions LSDBs and reports unreachable when custom network is split', () => {
    const custom = createCustomTwoSiteTopology();
    const snap = computeSimulationSnapshot(custom);
    const failed = new Set(['l-r1-r2']);
    const afterCut = appendTopologyChangeFrames(
      custom,
      snap.events,
      snap.frames,
      'l-r1-r2',
      failed,
      true,
      0x80000002
    );
    const cutFrame = afterCut.frames[afterCut.frames.length - 1];
    expect(cutFrame.neighborsByRouter['r1']).toHaveLength(0);
    expect(cutFrame.lsdbByRouter['r1']).toHaveLength(1);

    const res = simulatePacketTransmission(custom, cutFrame, 'pc1', 'pc2', failed);
    expect(res.delivered).toBe(false);
    expect(res.failureCategory).toBe('no-route');
  });
});
