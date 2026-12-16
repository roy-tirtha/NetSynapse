import { prefixToMask } from './ipUtils';
import { Device, DeviceType, NetworkLink, NetworkTopology } from './types';

export function addDeviceToTopology(
  topology: NetworkTopology,
  type: DeviceType,
  x: number,
  y: number
): { topology: NetworkTopology; createdDeviceId: string } {
  const count = topology.devices.filter((d) => d.type === type).length + 1;
  const prefix =
    type === 'router'
      ? 'R'
      : type === 'switch'
        ? 'SW'
        : type === 'server'
          ? 'SRV'
          : 'PC';
  const id = `${type}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const defaultDept = topology.departments[0]?.id || 'core';
  const defaultRouter = topology.devices.find((d) => d.type === 'router');
  const defaultGw =
    defaultRouter?.interfaces.find((i) => i.ip && i.prefixLen < 30)?.ip || '10.10.1.1';

  const usedIps = new Set(
    topology.devices.flatMap((d) => d.interfaces.map((i) => i.ip).filter(Boolean))
  );
  const usedRouterIds = new Set(
    topology.devices.map((d) => d.routerId).filter(Boolean)
  );
  let nextHostOctet = 100 + count;
  while (usedIps.has(`10.10.1.${nextHostOctet}`) && nextHostOctet < 254) {
    nextHostOctet++;
  }
  let nextRidOctet = count;
  while (usedRouterIds.has(`10.0.0.${nextRidOctet}`) && nextRidOctet < 254) {
    nextRidOctet++;
  }

  const newDevice: Device = {
    id,
    name: `${prefix}-${count}`,
    type,
    departmentId: defaultDept,
    x,
    y,
    routerId: type === 'router' ? `10.0.0.${nextRidOctet}` : undefined,
    ospfEnabled: type === 'router' ? true : undefined,
    areaId: type === 'router' ? '0.0.0.0' : undefined,
    defaultGateway: type === 'pc' || type === 'server' ? defaultGw : undefined,
    interfaces:
      type === 'pc' || type === 'server'
        ? [
            {
              id: `${id}-eth0`,
              name: 'Eth0',
              ip: `10.10.1.${nextHostOctet}`,
              subnetMask: '255.255.255.0',
              prefixLen: 24,
              ospfEnabled: false,
              cost: 1,
            },
          ]
        : [],
  };

  return {
    topology: { ...topology, devices: [...topology.devices, newDevice] },
    createdDeviceId: id,
  };
}

export function connectDevicesInTopology(
  topology: NetworkTopology,
  sourceId: string,
  targetId: string
): { topology: NetworkTopology; createdLinkId: string | null } {
  if (sourceId === targetId) return { topology, createdLinkId: null };
  const src = topology.devices.find((d) => d.id === sourceId);
  const dst = topology.devices.find((d) => d.id === targetId);
  if (!src || !dst) return { topology, createdLinkId: null };

  const alreadyLinked = topology.links.some(
    (l) =>
      (l.sourceDeviceId === sourceId && l.targetDeviceId === targetId) ||
      (l.sourceDeviceId === targetId && l.targetDeviceId === sourceId)
  );
  if (alreadyLinked) return { topology, createdLinkId: null };

  const linkId = `l-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const isBackbone = src.type === 'router' && dst.type === 'router';
  const cost = isBackbone ? 10 : 1;

  // Reuse an unlinked Eth0 interface on PC/Server if available, otherwise allocate a new interface
  const reusableSrcIf =
    (src.type === 'pc' || src.type === 'server') &&
    src.interfaces.find((i) => !i.linkId);
  const reusableDstIf =
    (dst.type === 'pc' || dst.type === 'server') &&
    dst.interfaces.find((i) => !i.linkId);

  const srcIfId = reusableSrcIf ? reusableSrcIf.id : `${src.id}-if-${Date.now()}-a`;
  const dstIfId = reusableDstIf ? reusableDstIf.id : `${dst.id}-if-${Date.now()}-b`;

  const p2pOctet = 10 + topology.links.length;
  const isRouterToSwitch =
    (src.type === 'router' && dst.type === 'switch') ||
    (dst.type === 'router' && src.type === 'switch');

  const newLink: NetworkLink = {
    id: linkId,
    sourceDeviceId: src.id,
    sourceInterfaceId: srcIfId,
    targetDeviceId: dst.id,
    targetInterfaceId: dstIfId,
    cost,
    bandwidthMbps: 1000,
    enabled: true,
  };

  const nextDevices = topology.devices.map((d) => {
    if (d.id === src.id) {
      if (reusableSrcIf) {
        return {
          ...d,
          interfaces: d.interfaces.map((i) =>
            i.id === reusableSrcIf.id ? { ...i, linkId } : i
          ),
        };
      }
      const lanIp = isRouterToSwitch && d.type === 'router' ? `10.10.1.1` : '';
      return {
        ...d,
        interfaces: [
          ...d.interfaces,
          {
            id: srcIfId,
            name: d.type === 'switch' ? `Fa0/${d.interfaces.length + 1}` : `Gig0/${d.interfaces.length}`,
            ip: isBackbone ? `172.16.${p2pOctet}.1` : lanIp,
            subnetMask: isBackbone ? prefixToMask(30) : lanIp ? prefixToMask(24) : '',
            prefixLen: isBackbone ? 30 : 24,
            ospfEnabled: d.type === 'router',
            cost,
            linkId,
          },
        ],
      };
    }
    if (d.id === dst.id) {
      if (reusableDstIf) {
        return {
          ...d,
          interfaces: d.interfaces.map((i) =>
            i.id === reusableDstIf.id ? { ...i, linkId } : i
          ),
        };
      }
      const lanIp = isRouterToSwitch && d.type === 'router' ? `10.10.1.1` : '';
      return {
        ...d,
        interfaces: [
          ...d.interfaces,
          {
            id: dstIfId,
            name: d.type === 'switch' ? `Fa0/${d.interfaces.length + 1}` : `Gig0/${d.interfaces.length}`,
            ip: isBackbone ? `172.16.${p2pOctet}.2` : lanIp,
            subnetMask: isBackbone ? prefixToMask(30) : lanIp ? prefixToMask(24) : '',
            prefixLen: isBackbone ? 30 : 24,
            ospfEnabled: d.type === 'router',
            cost,
            linkId,
          },
        ],
      };
    }
    return d;
  });

  return {
    topology: {
      ...topology,
      devices: nextDevices,
      links: [...topology.links, newLink],
    },
    createdLinkId: linkId,
  };
}

export function deleteDeviceFromTopology(
  topology: NetworkTopology,
  deviceId: string
): NetworkTopology {
  const removedLinks = new Set(
    topology.links
      .filter((l) => l.sourceDeviceId === deviceId || l.targetDeviceId === deviceId)
      .map((l) => l.id)
  );
  return {
    ...topology,
    devices: topology.devices
      .filter((d) => d.id !== deviceId)
      .map((d) => ({
        ...d,
        interfaces: d.interfaces.map((i) =>
          i.linkId && removedLinks.has(i.linkId) ? { ...i, linkId: undefined } : i
        ),
      })),
    links: topology.links.filter((l) => !removedLinks.has(l.id)),
  };
}

export function deleteLinkFromTopology(
  topology: NetworkTopology,
  linkId: string
): NetworkTopology {
  return {
    ...topology,
    devices: topology.devices.map((d) => ({
      ...d,
      interfaces: d.interfaces.map((i) =>
        i.linkId === linkId ? { ...i, linkId: undefined } : i
      ),
    })),
    links: topology.links.filter((l) => l.id !== linkId),
  };
}

export function repairSelections(
  topology: NetworkTopology,
  selectedDeviceId: string | null,
  selectedLinkId: string | null,
  packetSrcId: string,
  packetDstId: string,
  spfRootRouterId: string
) {
  const deviceIds = new Set(topology.devices.map((d) => d.id));
  const linkIds = new Set(topology.links.map((l) => l.id));
  const endpoints = topology.devices.filter(
    (d) => d.type === 'pc' || d.type === 'server' || d.type === 'router'
  );
  const routers = topology.devices.filter((d) => d.type === 'router');

  return {
    selectedDeviceId:
      selectedDeviceId && deviceIds.has(selectedDeviceId)
        ? selectedDeviceId
        : topology.devices[0]?.id ?? null,
    selectedLinkId:
      selectedLinkId && linkIds.has(selectedLinkId) ? selectedLinkId : null,
    packetSrcId: deviceIds.has(packetSrcId)
      ? packetSrcId
      : endpoints[0]?.id ?? '',
    packetDstId: deviceIds.has(packetDstId)
      ? packetDstId
      : endpoints[1]?.id ?? endpoints[0]?.id ?? '',
    spfRootRouterId: deviceIds.has(spfRootRouterId)
      ? spfRootRouterId
      : routers[0]?.id ?? '',
  };
}
