import { isValidIpv4, longestPrefixMatch, sameSubnet } from './ipUtils';
import {
  Device,
  NetworkLink,
  NetworkTopology,
  PacketTraceHop,
  PacketTransmissionResult,
  ProtocolStateFrame,
  ValidationIssue,
} from './types';

function findL2Path(
  startId: string,
  targetId: string,
  topology: NetworkTopology,
  activeLinks: NetworkLink[]
): { device: Device; link: NetworkLink }[] | null {
  const deviceMap = new Map(topology.devices.map((d) => [d.id, d]));
  const queue: { id: string; path: { device: Device; link: NetworkLink }[] }[] = [
    { id: startId, path: [] },
  ];
  const visited = new Set<string>([startId]);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const link of activeLinks) {
      const peerId =
        link.sourceDeviceId === curr.id
          ? link.targetDeviceId
          : link.targetDeviceId === curr.id
            ? link.sourceDeviceId
            : null;
      if (!peerId || visited.has(peerId)) continue;
      visited.add(peerId);
      const peer = deviceMap.get(peerId);
      if (!peer) continue;
      const nextPath = [...curr.path, { device: peer, link }];
      if (peer.id === targetId) {
        return nextPath;
      }
      if (peer.type === 'switch') {
        queue.push({ id: peer.id, path: nextPath });
      }
    }
  }
  return null;
}

function findGatewayRouterForDevice(
  deviceId: string,
  topology: NetworkTopology,
  activeLinks: NetworkLink[]
): {
  router: Device | null;
  routerInterfaceId: string | null;
  hopsToRouter: { device: Device; link: NetworkLink }[];
} {
  const deviceMap = new Map(topology.devices.map((d) => [d.id, d]));
  const start = deviceMap.get(deviceId);
  if (!start) return { router: null, routerInterfaceId: null, hopsToRouter: [] };
  if (start.type === 'router') {
    return { router: start, routerInterfaceId: null, hopsToRouter: [] };
  }

  const queue: { id: string; path: { device: Device; link: NetworkLink }[] }[] = [
    { id: start.id, path: [] },
  ];
  const visited = new Set<string>([start.id]);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const link of activeLinks) {
      const peerId =
        link.sourceDeviceId === curr.id
          ? link.targetDeviceId
          : link.targetDeviceId === curr.id
            ? link.sourceDeviceId
            : null;
      if (!peerId || visited.has(peerId)) continue;
      visited.add(peerId);
      const peer = deviceMap.get(peerId);
      if (!peer) continue;
      const nextPath = [...curr.path, { device: peer, link }];
      if (peer.type === 'router') {
        const routerIfaceId =
          link.sourceDeviceId === peer.id ? link.sourceInterfaceId : link.targetInterfaceId;
        return { router: peer, routerInterfaceId: routerIfaceId, hopsToRouter: nextPath };
      }
      if (peer.type === 'switch') {
        queue.push({ id: peer.id, path: nextPath });
      }
    }
  }

  return { router: null, routerInterfaceId: null, hopsToRouter: [] };
}

export function simulatePacketTransmission(
  topology: NetworkTopology,
  activeFrame: ProtocolStateFrame,
  sourceDeviceId: string,
  targetDeviceId: string,
  extraDisabledLinkIds: Set<string> = new Set(),
  validationIssues: ValidationIssue[] = []
): PacketTransmissionResult {
  const deviceMap = new Map(topology.devices.map((d) => [d.id, d]));
  const activeLinks = topology.links.filter(
    (l) => l.enabled && !extraDisabledLinkIds.has(l.id)
  );
  const srcDevice = deviceMap.get(sourceDeviceId);
  const dstDevice = deviceMap.get(targetDeviceId);

  if (!srcDevice || !dstDevice) {
    return {
      delivered: false,
      sourceDeviceId,
      targetDeviceId,
      sourceIp: '0.0.0.0',
      targetIp: '0.0.0.0',
      totalCost: 0,
      hopCount: 0,
      hops: [],
      pathDeviceIds: [],
      pathLinkIds: [],
      reason: 'Source or destination device not found in topology.',
      failureCategory: 'disconnected',
    };
  }

  const srcIface = srcDevice.interfaces.find((i) => i.ip);
  const dstIface = dstDevice.interfaces.find((i) => i.ip);
  const srcIp = srcIface?.ip || srcDevice.routerId || '';
  const dstIp = dstIface?.ip || dstDevice.routerId || '';

  const blockingIssue = validationIssues.find(
    (i) =>
      i.blocking &&
      (i.deviceId === srcDevice.id || i.deviceId === dstDevice.id || !i.deviceId)
  );
  if (blockingIssue) {
    return {
      delivered: false,
      sourceDeviceId,
      targetDeviceId,
      sourceIp: srcIp || 'Unassigned',
      targetIp: dstIp || 'Unassigned',
      totalCost: 0,
      hopCount: 0,
      hops: [
        {
          deviceId: srcDevice.id,
          deviceName: srcDevice.name,
          incomingLinkId: null,
          outgoingLinkId: null,
          action: 'Drop',
          costAccumulated: 0,
          hopCount: 0,
          note: `Blocked by configuration error: ${blockingIssue.message}`,
        },
      ],
      pathDeviceIds: [srcDevice.id],
      pathLinkIds: [],
      reason: `Configuration error: ${blockingIssue.message}`,
      failureCategory: 'validation',
    };
  }

  if (!isValidIpv4(srcIp) || !isValidIpv4(dstIp)) {
    return {
      delivered: false,
      sourceDeviceId,
      targetDeviceId,
      sourceIp: srcIp || 'Unassigned',
      targetIp: dstIp || 'Unassigned',
      totalCost: 0,
      hopCount: 0,
      hops: [],
      pathDeviceIds: [srcDevice.id],
      pathLinkIds: [],
      reason: `Missing valid IPv4 address on ${!isValidIpv4(srcIp) ? srcDevice.name : dstDevice.name}.`,
      failureCategory: 'validation',
    };
  }

  if (sourceDeviceId === targetDeviceId) {
    return {
      delivered: true,
      sourceDeviceId,
      targetDeviceId,
      sourceIp: srcIp,
      targetIp: dstIp,
      totalCost: 0,
      hopCount: 0,
      hops: [
        {
          deviceId: srcDevice.id,
          deviceName: srcDevice.name,
          incomingLinkId: null,
          outgoingLinkId: null,
          action: 'Deliver',
          costAccumulated: 0,
          hopCount: 0,
          note: 'Local loopback delivery.',
        },
      ],
      pathDeviceIds: [srcDevice.id],
      pathLinkIds: [],
      reason: 'Delivered locally.',
    };
  }

  // 1. Check direct L2 same-LAN path (without requiring OSPF)
  const l2Path = findL2Path(srcDevice.id, dstDevice.id, topology, activeLinks);
  if (l2Path && srcIface && dstIface) {
    if (sameSubnet(srcIface.ip, srcIface.prefixLen, dstIface.ip, dstIface.prefixLen)) {
      const hops: PacketTraceHop[] = [
        {
          deviceId: srcDevice.id,
          deviceName: srcDevice.name,
          incomingLinkId: null,
          outgoingLinkId: l2Path[0]?.link.id ?? null,
          action: 'Originate',
          costAccumulated: 0,
          hopCount: 0,
          note: `Same-LAN frame originated at ${srcDevice.name} (${srcIp}) for ${dstDevice.name} (${dstIp}).`,
        },
      ];
      const pathDeviceIds = [srcDevice.id];
      const pathLinkIds: string[] = [];
      let cost = 0;

      for (let i = 0; i < l2Path.length; i++) {
        const seg = l2Path[i];
        cost += seg.link.cost;
        pathDeviceIds.push(seg.device.id);
        pathLinkIds.push(seg.link.id);
        const isLast = i === l2Path.length - 1;
        hops.push({
          deviceId: seg.device.id,
          deviceName: seg.device.name,
          incomingLinkId: seg.link.id,
          outgoingLinkId: isLast ? null : l2Path[i + 1].link.id,
          action: isLast ? 'Deliver' : 'SwitchForward',
          costAccumulated: cost,
          hopCount: i + 1,
          note: isLast
            ? `Delivered directly on local LAN to ${dstDevice.name} (${dstIp}) without L3 routing.`
            : `L2 switch ${seg.device.name} forwards frame toward ${dstDevice.name}.`,
        });
      }

      return {
        delivered: true,
        sourceDeviceId,
        targetDeviceId,
        sourceIp: srcIp,
        targetIp: dstIp,
        totalCost: cost,
        hopCount: pathLinkIds.length,
        hops,
        pathDeviceIds,
        pathLinkIds,
        reason: `Delivered directly on same LAN to ${dstDevice.name} (${dstIp}) in ${pathLinkIds.length} hop(s).`,
      };
    } else if (srcDevice.type !== 'router' && dstDevice.type !== 'router') {
      return {
        delivered: false,
        sourceDeviceId,
        targetDeviceId,
        sourceIp: srcIp,
        targetIp: dstIp,
        totalCost: 0,
        hopCount: 0,
        hops: [
          {
            deviceId: srcDevice.id,
            deviceName: srcDevice.name,
            incomingLinkId: null,
            outgoingLinkId: null,
            action: 'Drop',
            costAccumulated: 0,
            hopCount: 0,
            note: `Incompatible subnets on same LAN: ${srcDevice.name} (${srcIp}/${srcIface.prefixLen}) vs ${dstDevice.name} (${dstIp}/${dstIface.prefixLen}).`,
          },
        ],
        pathDeviceIds: [srcDevice.id],
        pathLinkIds: [],
        reason: `Incompatible subnets: ${srcDevice.name} (${srcIp}/${srcIface.prefixLen}) and ${dstDevice.name} (${dstIp}/${dstIface.prefixLen}) are on the same L2 segment with mismatched subnets.`,
        failureCategory: 'subnet-mismatch',
      };
    }
  }

  // 2. L3 Routed Forwarding via Gateway & Installed Routing Tables
  const srcGw = findGatewayRouterForDevice(srcDevice.id, topology, activeLinks);
  const dstGw = findGatewayRouterForDevice(dstDevice.id, topology, activeLinks);

  const hops: PacketTraceHop[] = [];
  const pathDeviceIds: string[] = [srcDevice.id];
  const pathLinkIds: string[] = [];
  let costAccumulated = 0;

  hops.push({
    deviceId: srcDevice.id,
    deviceName: srcDevice.name,
    incomingLinkId: null,
    outgoingLinkId: srcGw.hopsToRouter[0]?.link.id ?? null,
    action: 'Originate',
    costAccumulated: 0,
    hopCount: 0,
    note: `Packet originated at ${srcDevice.name} (${srcIp}) destined for ${dstDevice.name} (${dstIp}).`,
  });

  if (!srcGw.router) {
    hops.push({
      deviceId: srcDevice.id,
      deviceName: srcDevice.name,
      incomingLinkId: null,
      outgoingLinkId: null,
      action: 'Drop',
      costAccumulated,
      hopCount: 0,
      note: `No reachable gateway router from ${srcDevice.name}.`,
    });
    return {
      delivered: false,
      sourceDeviceId,
      targetDeviceId,
      sourceIp: srcIp,
      targetIp: dstIp,
      totalCost: 0,
      hopCount: 0,
      hops,
      pathDeviceIds,
      pathLinkIds,
      reason: `Unreachable: ${srcDevice.name} has no active path to a gateway router.`,
      failureCategory: 'disconnected',
    };
  }

  // Validate endpoint gateway if source is PC/Server
  if (srcDevice.type === 'pc' || srcDevice.type === 'server') {
    const rIface = srcGw.router.interfaces.find((i) => i.id === srcGw.routerInterfaceId);
    const gw = srcDevice.defaultGateway?.trim();
    if (!gw || !isValidIpv4(gw) || (rIface && rIface.ip && gw !== rIface.ip)) {
      hops.push({
        deviceId: srcDevice.id,
        deviceName: srcDevice.name,
        incomingLinkId: null,
        outgoingLinkId: null,
        action: 'Drop',
        costAccumulated: 0,
        hopCount: 0,
        note: `Invalid default gateway "${gw || 'none'}" on ${srcDevice.name} (expected ${rIface?.ip || 'router LAN IP'}).`,
      });
      return {
        delivered: false,
        sourceDeviceId,
        targetDeviceId,
        sourceIp: srcIp,
        targetIp: dstIp,
        totalCost: 0,
        hopCount: 0,
        hops,
        pathDeviceIds,
        pathLinkIds,
        reason: `Gateway error on ${srcDevice.name}: default gateway must match ${srcGw.router.name} (${rIface?.ip || 'unassigned'}).`,
        failureCategory: 'gateway',
      };
    }
  }

  // Traverse source -> switch -> srcGw.router
  for (let i = 0; i < srcGw.hopsToRouter.length; i++) {
    const hop = srcGw.hopsToRouter[i];
    costAccumulated += hop.link.cost;
    pathDeviceIds.push(hop.device.id);
    pathLinkIds.push(hop.link.id);
    if (hop.device.type === 'switch') {
      hops.push({
        deviceId: hop.device.id,
        deviceName: hop.device.name,
        incomingLinkId: hop.link.id,
        outgoingLinkId: srcGw.hopsToRouter[i + 1]?.link.id ?? null,
        action: 'SwitchForward',
        costAccumulated,
        hopCount: pathLinkIds.length,
        note: `L2 switch ${hop.device.name} forwards frame toward gateway ${srcGw.router.name}.`,
      });
    }
  }

  // Hop-by-hop L3 Routing Table Lookup starting at srcGw.router
  let currRouter = srcGw.router;
  const visitedRouters = new Set<string>([currRouter.id]);

  while (dstGw.router && currRouter.id !== dstGw.router.id) {
    const rTable = activeFrame.routingTablesByRouter[currRouter.id] || [];
    const route = longestPrefixMatch(dstIp, rTable);

    if (!route || !route.nextHopDeviceId || route.pathLinkIds.length === 0) {
      hops.push({
        deviceId: currRouter.id,
        deviceName: currRouter.name,
        incomingLinkId: pathLinkIds[pathLinkIds.length - 1] ?? null,
        outgoingLinkId: null,
        action: 'Drop',
        costAccumulated,
        hopCount: pathLinkIds.length,
        note:
          currRouter.ospfEnabled === false
            ? `OSPF is disabled on ${currRouter.name}; no route to ${dstIp}.`
            : `No matching route in ${currRouter.name}'s routing table for ${dstIp}.`,
      });
      return {
        delivered: false,
        sourceDeviceId,
        targetDeviceId,
        sourceIp: srcIp,
        targetIp: dstIp,
        totalCost: costAccumulated,
        hopCount: pathLinkIds.length,
        hops,
        pathDeviceIds,
        pathLinkIds,
        reason:
          currRouter.ospfEnabled === false
            ? `Unreachable: OSPF is disabled on ${currRouter.name}, so it has no route to ${dstIp}.`
            : `No route to host ${dstIp} on ${currRouter.name} (check OSPF convergence or link connectivity).`,
        failureCategory: 'no-route',
      };
    }

    const nextLinkId = route.pathLinkIds[0];
    const link = activeLinks.find((l) => l.id === nextLinkId);
    const nextRouter = deviceMap.get(route.nextHopDeviceId);
    if (!link || !nextRouter || visitedRouters.has(nextRouter.id)) {
      hops.push({
        deviceId: currRouter.id,
        deviceName: currRouter.name,
        incomingLinkId: pathLinkIds[pathLinkIds.length - 1] ?? null,
        outgoingLinkId: null,
        action: 'Drop',
        costAccumulated,
        hopCount: pathLinkIds.length,
        note: `Next-hop link toward ${route.nextHopDeviceName} is down or unreachable.`,
      });
      return {
        delivered: false,
        sourceDeviceId,
        targetDeviceId,
        sourceIp: srcIp,
        targetIp: dstIp,
        totalCost: costAccumulated,
        hopCount: pathLinkIds.length,
        hops,
        pathDeviceIds,
        pathLinkIds,
        reason: `Link down: Next-hop link from ${currRouter.name} to ${route.nextHopDeviceName} is unavailable.`,
        failureCategory: 'link-down',
      };
    }

    hops.push({
      deviceId: currRouter.id,
      deviceName: currRouter.name,
      incomingLinkId: pathLinkIds[pathLinkIds.length - 1] ?? null,
      outgoingLinkId: link.id,
      action: 'RouteLookup',
      nextHopName: nextRouter.name,
      costAccumulated,
      hopCount: pathLinkIds.length,
      note: `${currRouter.name} matches ${route.destinationSubnet} → next-hop ${nextRouter.name} (link cost ${link.cost}, OSPF metric ${route.cost}).`,
    });

    costAccumulated += link.cost;
    pathDeviceIds.push(nextRouter.id);
    pathLinkIds.push(link.id);
    visitedRouters.add(nextRouter.id);
    currRouter = nextRouter;
  }

  if (!dstGw.router) {
    hops.push({
      deviceId: currRouter.id,
      deviceName: currRouter.name,
      incomingLinkId: pathLinkIds[pathLinkIds.length - 1] ?? null,
      outgoingLinkId: null,
      action: 'Drop',
      costAccumulated,
      hopCount: pathLinkIds.length,
      note: `Destination ${dstDevice.name} (${dstIp}) is disconnected from any active gateway router.`,
    });
    return {
      delivered: false,
      sourceDeviceId,
      targetDeviceId,
      sourceIp: srcIp,
      targetIp: dstIp,
      totalCost: costAccumulated,
      hopCount: pathLinkIds.length,
      hops,
      pathDeviceIds,
      pathLinkIds,
      reason: `Unreachable: Destination ${dstDevice.name} has no active LAN connection.`,
      failureCategory: 'disconnected',
    };
  }

  // Verify destination is in a Connected route on dstGw.router (if dst is not the router itself)
  if (dstDevice.id !== dstGw.router.id) {
    const dstTable = activeFrame.routingTablesByRouter[dstGw.router.id] || [];
    const connectedMatch = longestPrefixMatch(dstIp, dstTable);
    if (!connectedMatch || connectedMatch.protocol !== 'Connected') {
      hops.push({
        deviceId: dstGw.router.id,
        deviceName: dstGw.router.name,
        incomingLinkId: pathLinkIds[pathLinkIds.length - 1] ?? null,
        outgoingLinkId: null,
        action: 'Drop',
        costAccumulated,
        hopCount: pathLinkIds.length,
        note: `Destination ${dstIp} is not in ${dstGw.router.name}'s connected LAN subnet.`,
      });
      return {
        delivered: false,
        sourceDeviceId,
        targetDeviceId,
        sourceIp: srcIp,
        targetIp: dstIp,
        totalCost: costAccumulated,
        hopCount: pathLinkIds.length,
        hops,
        pathDeviceIds,
        pathLinkIds,
        reason: `Subnet mismatch: ${dstDevice.name} (${dstIp}) does not belong to ${dstGw.router.name}'s attached LAN subnet.`,
        failureCategory: 'subnet-mismatch',
      };
    }

    for (let i = dstGw.hopsToRouter.length - 1; i >= 0; i--) {
      const hop = dstGw.hopsToRouter[i];
      const nextDeviceId =
        i === 0 ? dstDevice.id : dstGw.hopsToRouter[i - 1].device.id;
      const nextDevice = deviceMap.get(nextDeviceId)!;

      // Record the egress router's L3 Connected-subnet lookup before L2 delivery
      if (i === dstGw.hopsToRouter.length - 1) {
        hops.push({
          deviceId: dstGw.router.id,
          deviceName: dstGw.router.name,
          incomingLinkId: pathLinkIds[pathLinkIds.length - 1] ?? null,
          outgoingLinkId: hop.link.id,
          action: 'RouteLookup',
          nextHopName: nextDevice.name,
          costAccumulated,
          hopCount: pathLinkIds.length,
          note: `${dstGw.router.name} matches ${connectedMatch.destinationSubnet} (Connected) → forwarding onto local LAN toward ${dstDevice.name}.`,
        });
      }

      costAccumulated += hop.link.cost;
      pathDeviceIds.push(nextDevice.id);
      pathLinkIds.push(hop.link.id);

      if (nextDevice.id === dstDevice.id) {
        hops.push({
          deviceId: nextDevice.id,
          deviceName: nextDevice.name,
          incomingLinkId: hop.link.id,
          outgoingLinkId: null,
          action: 'Deliver',
          costAccumulated,
          hopCount: pathLinkIds.length,
          note: `Delivered to ${dstDevice.name} (${dstIp}) — ${pathLinkIds.length} hops, total OSPF metric ${costAccumulated}.`,
        });
      } else {
        hops.push({
          deviceId: nextDevice.id,
          deviceName: nextDevice.name,
          incomingLinkId: hop.link.id,
          outgoingLinkId: dstGw.hopsToRouter[i - 1].link.id,
          action: 'SwitchForward',
          costAccumulated,
          hopCount: pathLinkIds.length,
          note: `L2 switch ${nextDevice.name} forwards frame to ${dstDevice.name}.`,
        });
      }
    }
  } else {
    hops.push({
      deviceId: dstDevice.id,
      deviceName: dstDevice.name,
      incomingLinkId: pathLinkIds[pathLinkIds.length - 1] ?? null,
      outgoingLinkId: null,
      action: 'Deliver',
      costAccumulated,
      hopCount: pathLinkIds.length,
      note: `Delivered to router ${dstDevice.name} (${dstIp}) — ${pathLinkIds.length} hops, total OSPF metric ${costAccumulated}.`,
    });
  }

  return {
    delivered: true,
    sourceDeviceId,
    targetDeviceId,
    sourceIp: srcIp,
    targetIp: dstIp,
    totalCost: costAccumulated,
    hopCount: pathLinkIds.length,
    hops,
    pathDeviceIds,
    pathLinkIds,
    reason: `Delivered to ${dstDevice.name} (${dstIp}) via ${pathLinkIds.length} hops (OSPF metric ${costAccumulated}).`,
  };
}
