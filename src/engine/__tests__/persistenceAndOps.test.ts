import { describe, expect, it } from 'vitest';
import { createEnterpriseTopology } from '../enterpriseTemplate';
import { NetworkTopology } from '../types';
import {
  isValidSavedTopology,
  loadTopologyFromStorage,
  saveTopologyToStorage,
} from '../persistence';
import {
  addDeviceToTopology,
  connectDevicesInTopology,
  deleteDeviceFromTopology,
  repairSelections,
} from '../topologyOps';

describe('Persistence & Topology Operations', () => {
  it('saves and loads valid topology with schema validation', () => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };
    const topo = createEnterpriseTopology();
    const saveRes = saveTopologyToStorage(topo, mockStorage);
    expect(saveRes.ok).toBe(true);

    const loadRes = loadTopologyFromStorage(mockStorage);
    expect(loadRes.ok).toBe(true);
    if (loadRes.ok) {
      expect(loadRes.topology.devices).toHaveLength(topo.devices.length);
    }
  });

  it('rejects corrupted JSON and invalid schema in LocalStorage', () => {
    const badJsonStorage = { getItem: () => '{bad json' };
    expect(loadTopologyFromStorage(badJsonStorage).ok).toBe(false);

    const badSchemaStorage = { getItem: () => JSON.stringify({ id: 'x', devices: 'nope' }) };
    expect(loadTopologyFromStorage(badSchemaStorage).ok).toBe(false);
    expect(isValidSavedTopology({ id: 'x', name: 'y', departments: [], devices: [{}], links: [] })).toBe(false);
  });

  it('handles LocalStorage write quota errors gracefully', () => {
    const failingStorage = {
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const res = saveTopologyToStorage(createEnterpriseTopology(), failingStorage);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toContain('QuotaExceededError');
    }
  });

  it('repairs stale enterprise selections when loading a custom topology', () => {
    let custom: NetworkTopology = {
      id: 'custom-1',
      name: 'Custom',
      departments: [{ id: 'core', name: 'Core', subnet: '10.10.1.0/24', color: '#2563eb' }],
      devices: [],
      links: [],
    };
    const r1 = addDeviceToTopology(custom, 'router', 300, 200);
    custom = r1.topology;
    const pc1 = addDeviceToTopology(custom, 'pc', 150, 200);
    custom = pc1.topology;
    const pc2 = addDeviceToTopology(custom, 'pc', 450, 200);
    custom = pc2.topology;
    const conn = connectDevicesInTopology(custom, pc1.createdDeviceId, r1.createdDeviceId);
    custom = conn.topology;

    const repaired = repairSelections(
      custom,
      'r-hr',
      'l-it-fin',
      'pc-hr',
      'srv-fin',
      'r-hr'
    );
    expect(repaired.selectedDeviceId).toBe(r1.createdDeviceId);
    expect(repaired.selectedLinkId).toBeNull();
    expect(repaired.spfRootRouterId).toBe(r1.createdDeviceId);
    expect(repaired.packetSrcId).toBe(r1.createdDeviceId);
    expect(repaired.packetDstId).toBe(pc1.createdDeviceId);

    const afterDelete = deleteDeviceFromTopology(custom, pc1.createdDeviceId);
    expect(afterDelete.links).toHaveLength(0);
  });

  it('assigns non-colliding default IPs when adding multiple endpoints of different types', () => {
    let custom: NetworkTopology = {
      id: 'custom-ips',
      name: 'Custom IPs',
      departments: [{ id: 'core', name: 'Core', subnet: '10.10.1.0/24', color: '#2563eb' }],
      devices: [],
      links: [],
    };
    const pc = addDeviceToTopology(custom, 'pc', 150, 200);
    custom = pc.topology;
    const srv = addDeviceToTopology(custom, 'server', 350, 200);
    custom = srv.topology;
    const ips = custom.devices.map((d) => d.interfaces[0]?.ip);
    expect(new Set(ips).size).toBe(2);
  });
});
