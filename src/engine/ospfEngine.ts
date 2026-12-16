import {
  Device,
  LsaEntry,
  NetworkLink,
  NetworkTopology,
  OspfNeighbor,
  PacketTraceHop,
  PacketTransmissionResult,
  RoutingTableEntry,
  SimulationEvent,
  SimulationSnapshot,
  SpfCandidate,
  SpfStep,
  SpfTreeEdge,
  ValidationIssue,
} from './types';

function ipToSubnetCidr(ip: string, prefixLen: number): string {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return `${ip}/${prefixLen}`;
  }
  const ipNum =
    ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
  const mask = prefixLen === 0 ? 0 : (0xffffffff << (32 - prefixLen)) >>> 0;
  const net = (ipNum & mask) >>> 0;
  return `${(net >>> 24) & 255}.${(net >>> 16) & 255}.${(net >>> 8) & 255}.${net & 255}/${prefixLen}`;
}

export function validateTopology(topology: NetworkTopology): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const routerIds = new Map<string, Device>();
  const ipMap = new Map<string, Device>();
  const deviceIds = new Set(topology.devices.map((d) => d.id));
  const linkIds = new Set(topology.links.map((l) => l.id));
  const validIpv4 = (value: string) => {
    const p = value.split('.');
    return p.length === 4 && p.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
  };

  for (const device of topology.devices) {
    if (device.type === 'router' && device.ospfEnabled !== false) {
      if (!device.routerId || !validIpv4(device.routerId)) {
        issues.push({
          severity: 'error',
          deviceId: device.id,
          message: `Router ${device.name} has OSPF enabled but no Router ID configured.`,
        });
      } else if (routerIds.has(device.routerId)) {
        issues.push({
          severity: 'error',
          deviceId: device.id,
          message: `Duplicate OSPF Router ID ${device.routerId} on ${device.name} and ${routerIds.get(device.routerId)!.name}.`,
        });
      } else {
        routerIds.set(device.routerId, device);
      }
    }

    for (const iface of device.interfaces) {
      if (!Number.isInteger(iface.prefixLen) || iface.prefixLen < 0 || iface.prefixLen > 32) {
        issues.push({ severity: 'error', deviceId: device.id, message: `${device.name} interface ${iface.name} has an invalid IPv4 prefix.` });
      }
      if (iface.ip && iface.ip.trim() && !validIpv4(iface.ip)) {
        issues.push({ severity: 'error', deviceId: device.id, message: `${device.name} interface ${iface.name} has an invalid IPv4 address.` });
      }
      if (iface.linkId && !linkIds.has(iface.linkId)) {
        issues.push({ severity: 'error', deviceId: device.id, message: `${device.name} interface ${iface.name} refers to a missing link.` });
      }
      if (iface.cost < 1 || !Number.isFinite(iface.cost)) {
        issues.push({ severity: 'error', deviceId: device.id, message: `${device.name} interface ${iface.name} has invalid cost.` });
      }
      if (iface.ip && iface.ip.trim()) {
        if (ipMap.has(iface.ip)) {
          issues.push({
            severity: 'error',
            deviceId: device.id,
            message: `Duplicate IP address ${iface.ip} on ${device.name} and ${ipMap.get(iface.ip)!.name}.`,
          });
        } else {
          ipMap.set(iface.ip, device);
        }
      }
    }
  }

  for (const link of topology.links) {
    if (!deviceIds.has(link.sourceDeviceId) || !deviceIds.has(link.targetDeviceId)) {
      issues.push({ severity: 'error', linkId: link.id, message: `Link ${link.id} refers to a missing device.` });
    }
    if (link.cost <= 0) {
      issues.push({
        severity: 'error',
        linkId: link.id,
        message: `Link ${link.id} has invalid OSPF cost (${link.cost}). Cost must be >= 1.`,
      });
    }
    if (!link.enabled) {
      issues.push({
        severity: 'warning',
        linkId: link.id,
        message: `Link between ${link.sourceDeviceId} and ${link.targetDeviceId} is administratively down.`,
      });
    }
  }

  return issues;
}

function getActiveLinks(topology: NetworkTopology, extraDisabledLinkIds: Set<string>): NetworkLink[] {
  return topology.links.filter((l) => l.enabled && !extraDisabledLinkIds.has(l.id));
}

function findConnectedLanSubnetsForRouter(
  router: Device,
  topology: NetworkTopology,
  activeLinks: NetworkLink[]
): { subnet: string; outInterface: string; cost: number; departmentName: string; pathDeviceIds: string[]; pathLinkIds: string[] }[] {
  const deviceMap = new Map(topology.devices.map((d) => [d.id, d]));
  const deptMap = new Map(topology.departments.map((d) => [d.id, d]));
  const results: {
    subnet: string;
    outInterface: string;
    cost: number;
    departmentName: string;
    pathDeviceIds: string[];
    pathLinkIds: string[];
  }[] = [];
  const seenSubnets = new Set<string>();

  for (const iface of router.interfaces) {
    if (!iface.ip || iface.prefixLen >= 30 || !iface.linkId) continue; // only advertise attached LANs
    const link = activeLinks.find((l) => l.id === iface.linkId);
    if (!link) continue;
    const peerId = link.sourceDeviceId === router.id ? link.targetDeviceId : link.sourceDeviceId;
    const peer = deviceMap.get(peerId);
    if (!peer || peer.type === 'router') continue;
    const subnet = ipToSubnetCidr(iface.ip, iface.prefixLen);
    if (seenSubnets.has(subnet)) continue;
    seenSubnets.add(subnet);

    const dept = deptMap.get(router.departmentId);
    const pathDeviceIds = [router.id];
    const pathLinkIds: string[] = [];
    pathDeviceIds.push(peer.id);
    pathLinkIds.push(link.id);

    results.push({
      subnet,
      outInterface: iface.name,
      cost: iface.cost || 1,
      departmentName: dept ? dept.name : router.name,
      pathDeviceIds,
      pathLinkIds,
    });
  }

  return results;
}

export function runDijkstraSpf(
  rootRouter: Device,
  ospfRouters: Device[],
  lsdb: LsaEntry[]
): {
  steps: SpfStep[];
  bestPaths: Map<string, { cost: number; nextHopDeviceId: string | null; viaLinkId: string | null; pathDeviceIds: string[]; pathLinkIds: string[] }>;
} {
  const routerById = new Map(ospfRouters.map((r) => [r.id, r]));
  const lsaByDeviceId = new Map(lsdb.map((l) => [l.advertisingDeviceId, l]));

  const dist = new Map<string, number>();
  const parent = new Map<string, { prevDeviceId: string; linkId: string } | null>();
  const visited = new Set<string>();
  const steps: SpfStep[] = [];
  const treeEdges: SpfTreeEdge[] = [];

  for (const r of ospfRouters) {
    dist.set(r.id, r.id === rootRouter.id ? 0 : Infinity);
    parent.set(r.id, null);
  }

  let stepIndex = 0;

  while (visited.size < ospfRouters.length) {
    // Pick unvisited node with smallest distance (tie-break deterministically by routerId)
    let currentId: string | null = null;
    let bestDist = Infinity;
    for (const r of ospfRouters) {
      if (visited.has(r.id)) continue;
      const d = dist.get(r.id) ?? Infinity;
      if (
        d < bestDist ||
        (d === bestDist && currentId !== null && (r.routerId ?? r.id) < (routerById.get(currentId)?.routerId ?? currentId))
      ) {
        bestDist = d;
        currentId = r.id;
      }
    }

    if (currentId === null || bestDist === Infinity) break;

    visited.add(currentId);
    const currentRouter = routerById.get(currentId)!;
    const pInfo = parent.get(currentId);
    if (pInfo) {
      const linkCost = (dist.get(currentId)! - dist.get(pInfo.prevDeviceId)!);
      treeEdges.push({
        fromDeviceId: pInfo.prevDeviceId,
        toDeviceId: currentId,
        linkId: pInfo.linkId,
        cost: linkCost,
      });
    }

    // Relax neighbors from LSDB
    const lsa = lsaByDeviceId.get(currentId);
    if (lsa) {
      for (const adj of lsa.links) {
        if (visited.has(adj.targetDeviceId)) continue;
        const alt = bestDist + adj.cost;
        const prevBest = dist.get(adj.targetDeviceId) ?? Infinity;
        if (alt < prevBest) {
          dist.set(adj.targetDeviceId, alt);
          parent.set(adj.targetDeviceId, { prevDeviceId: currentId, linkId: adj.linkId });
        }
      }
    }

    // Build tentative list snapshot
    const tentative: SpfCandidate[] = ospfRouters
      .filter((r) => !visited.has(r.id) && (dist.get(r.id) ?? Infinity) < Infinity)
      .map((r) => {
        const pathInfo = reconstructPath(rootRouter.id, r.id, parent);
        return {
          routerId: r.routerId || r.id,
          deviceId: r.id,
          deviceName: r.name,
          cost: dist.get(r.id)!,
          nextHopDeviceId: pathInfo.pathDeviceIds[1] ?? null,
          viaLinkId: pathInfo.pathLinkIds[0] ?? null,
        };
      })
      .sort((a, b) => a.cost - b.cost);

    steps.push({
      stepIndex: stepIndex++,
      currentRouterId: currentRouter.routerId || currentRouter.id,
      currentDeviceId: currentRouter.id,
      currentDeviceName: currentRouter.name,
      tentative,
      visited: Array.from(visited),
      treeEdges: [...treeEdges],
      description:
        currentId === rootRouter.id
          ? `Initialize SPF tree at root ${rootRouter.name} (${rootRouter.routerId}) with cost 0.`
          : `Select ${currentRouter.name} (cost ${bestDist}) from tentative list, add to SPT, and relax its LSA neighbors.`,
    });
  }

  const bestPaths = new Map<
    string,
    { cost: number; nextHopDeviceId: string | null; viaLinkId: string | null; pathDeviceIds: string[]; pathLinkIds: string[] }
  >();

  for (const r of ospfRouters) {
    const d = dist.get(r.id) ?? Infinity;
    if (d < Infinity) {
      const pathInfo = reconstructPath(rootRouter.id, r.id, parent);
      bestPaths.set(r.id, {
        cost: d,
        nextHopDeviceId: pathInfo.pathDeviceIds[1] ?? null,
        viaLinkId: pathInfo.pathLinkIds[0] ?? null,
        pathDeviceIds: pathInfo.pathDeviceIds,
        pathLinkIds: pathInfo.pathLinkIds,
      });
    }
  }

  return { steps, bestPaths };
}

function reconstructPath(
  rootId: string,
  targetId: string,
  parent: Map<string, { prevDeviceId: string; linkId: string } | null>
): { pathDeviceIds: string[]; pathLinkIds: string[] } {
  const devices: string[] = [];
  const links: string[] = [];
  let curr: string | null = targetId;

  while (curr) {
    devices.unshift(curr);
    if (curr === rootId) break;
    const p = parent.get(curr);
    if (!p) break;
    links.unshift(p.linkId);
    curr = p.prevDeviceId;
  }

  return { pathDeviceIds: devices, pathLinkIds: links };
}

export function computeSimulationSnapshot(
  topology: NetworkTopology,
  extraDisabledLinkIds: Set<string> = new Set(),
  lsaSequenceBase = 0x80000001
): SimulationSnapshot {
  const validationIssues = validateTopology(topology);
  const activeLinks = getActiveLinks(topology, extraDisabledLinkIds);
  const ospfRouters = topology.devices.filter(
    (d) => d.type === 'router' && d.ospfEnabled !== false
  );
  const routerById = new Map(ospfRouters.map((r) => [r.id, r]));

  const neighborsByRouter: Record<string, OspfNeighbor[]> = {};
  for (const r of ospfRouters) neighborsByRouter[r.id] = [];

  const events: SimulationEvent[] = [];
  let stepCounter = 1;
  let timeMs = 0;

  // 1. Discover P2P router adjacencies
  const routerLinks = activeLinks.filter(
    (l) => routerById.has(l.sourceDeviceId) && routerById.has(l.targetDeviceId)
  );

  for (const link of routerLinks) {
    const rA = routerById.get(link.sourceDeviceId)!;
    const rB = routerById.get(link.targetDeviceId)!;
    const ifA = rA.interfaces.find((i) => i.id === link.sourceInterfaceId);
    const ifB = rB.interfaces.find((i) => i.id === link.targetInterfaceId);

    neighborsByRouter[rA.id].push({
      routerId: rB.routerId || rB.id,
      deviceId: rB.id,
      deviceName: rB.name,
      interfaceName: ifA?.name || 'Eth',
      state: 'Full',
      cost: link.cost,
      linkId: link.id,
    });

    neighborsByRouter[rB.id].push({
      routerId: rA.routerId || rA.id,
      deviceId: rA.id,
      deviceName: rA.name,
      interfaceName: ifB?.name || 'Eth',
      state: 'Full',
      cost: link.cost,
      linkId: link.id,
    });

    events.push({
      id: `ev-hello-${link.id}`,
      step: stepCounter++,
      timestampMs: (timeMs += 120),
      phase: 'Discovery',
      packetType: 'Hello',
      sourceDeviceId: rA.id,
      targetDeviceId: rB.id,
      linkId: link.id,
      title: `Hello Exchange: ${rA.name} ↔ ${rB.name}`,
      detail: `${rA.name} (${rA.routerId}) and ${rB.name} (${rB.routerId}) exchange OSPF Hello packets on ${ifA?.name ?? 'link'} ↔ ${ifB?.name ?? 'link'} (Area 0.0.0.0) and reach 2-Way state.`,
    });
  }

  // 2. Build LSDB (Router-LSAs for each OSPF router)
  const lsdb: LsaEntry[] = ospfRouters.map((router) => {
    const neighbors = neighborsByRouter[router.id] || [];
    const connectedLans = findConnectedLanSubnetsForRouter(router, topology, activeLinks);
    return {
      lsaId: router.routerId || router.id,
      advertisingRouterId: router.routerId || router.id,
      advertisingDeviceId: router.id,
      advertisingDeviceName: router.name,
      sequenceNumber: lsaSequenceBase,
      areaId: router.areaId || '0.0.0.0',
      links: neighbors.map((n) => ({
        targetRouterId: n.routerId,
        targetDeviceId: n.deviceId,
        targetDeviceName: n.deviceName,
        cost: n.cost,
        linkId: n.linkId,
      })),
      stubSubnets: connectedLans.map((lan) => ({
        subnet: lan.subnet,
        cost: lan.cost,
        departmentName: lan.departmentName,
      })),
    };
  });

  // Add Database Sync events (DBD, LSR, LSU, LSAck) for the backbone
  for (const link of routerLinks) {
    const rA = routerById.get(link.sourceDeviceId)!;
    const rB = routerById.get(link.targetDeviceId)!;
    events.push({
      id: `ev-dbd-${link.id}`,
      step: stepCounter++,
      timestampMs: (timeMs += 100),
      phase: 'DatabaseSync',
      packetType: 'DBD',
      sourceDeviceId: rA.id,
      targetDeviceId: rB.id,
      linkId: link.id,
      title: `DBD Summary: ${rA.name} → ${rB.name}`,
      detail: `${rA.name} sends Database Description (DBD) headers to ${rB.name} during ExStart/Exchange.`,
    });
    events.push({
      id: `ev-lsr-${link.id}`,
      step: stepCounter++,
      timestampMs: (timeMs += 100),
      phase: 'DatabaseSync',
      packetType: 'LSR',
      sourceDeviceId: rB.id,
      targetDeviceId: rA.id,
      linkId: link.id,
      title: `LSR Request: ${rB.name} → ${rA.name}`,
      detail: `${rB.name} requests the missing Router-LSA headers from ${rA.name} after comparing DBD summaries.`,
    });
    events.push({
      id: `ev-lsu-${link.id}`,
      step: stepCounter++,
      timestampMs: (timeMs += 100),
      phase: 'DatabaseSync',
      packetType: 'LSU',
      sourceDeviceId: rA.id,
      targetDeviceId: rB.id,
      linkId: link.id,
      title: `LSU Update: ${rA.name} → ${rB.name}`,
      detail: `${rA.name} floods the requested Link-State Advertisement so ${rB.name} can install it in the Area 0 LSDB.`,
    });
    events.push({
      id: `ev-lsack-${link.id}`,
      step: stepCounter++,
      timestampMs: (timeMs += 100),
      phase: 'DatabaseSync',
      packetType: 'LSAck',
      sourceDeviceId: rB.id,
      targetDeviceId: rA.id,
      linkId: link.id,
      title: `LSAck: ${rB.name} → ${rA.name}`,
      detail: `${rB.name} acknowledges receipt of the LSA; database synchronization completes and the adjacency reaches Full.`,
    });
  }

  // 3. Run SPF and build Routing Tables for every OSPF router
  const spfStepsByRouter: Record<string, SpfStep[]> = {};
  const routingTablesByRouter: Record<string, RoutingTableEntry[]> = {};
  const connectedLansByRouter = new Map(
    ospfRouters.map((r) => [r.id, findConnectedLanSubnetsForRouter(r, topology, activeLinks)])
  );

  for (const rootRouter of ospfRouters) {
    const { steps, bestPaths } = runDijkstraSpf(rootRouter, ospfRouters, lsdb);
    spfStepsByRouter[rootRouter.id] = steps;

    const table: RoutingTableEntry[] = [];
    // Connected LANs
    for (const lan of connectedLansByRouter.get(rootRouter.id) || []) {
      table.push({
        destinationSubnet: lan.subnet,
        destinationName: `${lan.departmentName} LAN`,
        nextHopIp: 'Directly Connected',
        nextHopDeviceId: null,
        nextHopDeviceName: 'Connected',
        outInterface: lan.outInterface,
        cost: lan.cost,
        protocol: 'Connected',
        pathDeviceIds: lan.pathDeviceIds,
        pathLinkIds: lan.pathLinkIds,
      });
    }

    // Remote OSPF LANs
    for (const targetRouter of ospfRouters) {
      if (targetRouter.id === rootRouter.id) continue;
      const path = bestPaths.get(targetRouter.id);
      if (!path || !path.nextHopDeviceId || !path.viaLinkId) continue;

      const nextHopRouter = routerById.get(path.nextHopDeviceId)!;
      const viaLink = activeLinks.find((l) => l.id === path.viaLinkId)!;
      const outIfaceId =
        viaLink.sourceDeviceId === rootRouter.id
          ? viaLink.sourceInterfaceId
          : viaLink.targetInterfaceId;
      const nextHopIfaceId =
        viaLink.sourceDeviceId === nextHopRouter.id
          ? viaLink.sourceInterfaceId
          : viaLink.targetInterfaceId;
      const outIface = rootRouter.interfaces.find((i) => i.id === outIfaceId);
      const nextHopIface = nextHopRouter.interfaces.find((i) => i.id === nextHopIfaceId);

      for (const remoteLan of connectedLansByRouter.get(targetRouter.id) || []) {
        table.push({
          destinationSubnet: remoteLan.subnet,
          destinationName: `${remoteLan.departmentName} LAN`,
          nextHopIp: nextHopIface?.ip || nextHopRouter.routerId || nextHopRouter.name,
          nextHopDeviceId: nextHopRouter.id,
          nextHopDeviceName: nextHopRouter.name,
          outInterface: outIface?.name || 'Eth',
          cost: path.cost + remoteLan.cost,
          protocol: 'OSPF',
          pathDeviceIds: path.pathDeviceIds,
          pathLinkIds: path.pathLinkIds,
        });
      }
    }

    routingTablesByRouter[rootRouter.id] = table;

    events.push({
      id: `ev-spf-${rootRouter.id}`,
      step: stepCounter++,
      timestampMs: (timeMs += 80),
      phase: 'SPF',
      sourceDeviceId: rootRouter.id,
      targetDeviceId: rootRouter.id,
      title: `SPF Computed on ${rootRouter.name}`,
      detail: `${rootRouter.name} executed Dijkstra SPF over ${lsdb.length} Router-LSAs and installed ${table.length} routes.`,
    });
  }

  return {
    neighborsByRouter,
    lsdb,
    spfStepsByRouter,
    routingTablesByRouter,
    events,
    validationIssues,
  };
}

function findGatewayRouterForDevice(
  deviceId: string,
  topology: NetworkTopology,
  activeLinks: NetworkLink[]
): { router: Device | null; hopsToRouter: { device: Device; link: NetworkLink }[] } {
  const deviceMap = new Map(topology.devices.map((d) => [d.id, d]));
  const start = deviceMap.get(deviceId);
  if (!start) return { router: null, hopsToRouter: [] };
  if (start.type === 'router') return { router: start, hopsToRouter: [] };

  // BFS through switches to find the attached router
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
        return { router: peer, hopsToRouter: nextPath };
      }
      if (peer.type === 'switch') {
        queue.push({ id: peer.id, path: nextPath });
      }
    }
  }

  return { router: null, hopsToRouter: [] };
}

export function simulatePacketTransmission(
  topology: NetworkTopology,
  snapshot: SimulationSnapshot,
  sourceDeviceId: string,
  targetDeviceId: string,
  extraDisabledLinkIds: Set<string> = new Set()
): PacketTransmissionResult {
  const deviceMap = new Map(topology.devices.map((d) => [d.id, d]));
  const activeLinks = getActiveLinks(topology, extraDisabledLinkIds);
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
      hops: [],
      pathDeviceIds: [],
      pathLinkIds: [],
      reason: 'Source or destination device not found in topology.',
    };
  }

  const srcIp = srcDevice.interfaces.find((i) => i.ip)?.ip || srcDevice.routerId || srcDevice.name;
  const dstIp = dstDevice.interfaces.find((i) => i.ip)?.ip || dstDevice.routerId || dstDevice.name;

  if (sourceDeviceId === targetDeviceId) {
    return {
      delivered: true,
      sourceDeviceId,
      targetDeviceId,
      sourceIp: srcIp,
      targetIp: dstIp,
      totalCost: 0,
      hops: [
        {
          deviceId: srcDevice.id,
          deviceName: srcDevice.name,
          incomingLinkId: null,
          outgoingLinkId: null,
          action: 'Deliver',
          costAccumulated: 0,
          note: 'Local loopback delivery.',
        },
      ],
      pathDeviceIds: [srcDevice.id],
      pathLinkIds: [],
      reason: 'Delivered locally.',
    };
  }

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
      note: `No reachable gateway router from ${srcDevice.name}.`,
    });
    return {
      delivered: false,
      sourceDeviceId,
      targetDeviceId,
      sourceIp: srcIp,
      targetIp: dstIp,
      totalCost: costAccumulated,
      hops,
      pathDeviceIds,
      pathLinkIds,
      reason: `Unreachable: ${srcDevice.name} has no active path to a gateway router.`,
    };
  }

  // Traverse from source device -> switch(es) -> source gateway router
  for (let i = 0; i < srcGw.hopsToRouter.length; i++) {
    const hop = srcGw.hopsToRouter[i];
    costAccumulated += hop.link.cost;
    pathDeviceIds.push(hop.device.id);
    pathLinkIds.push(hop.link.id);
    const nextLink = srcGw.hopsToRouter[i + 1]?.link.id ?? null;
    if (hop.device.type === 'switch') {
      hops.push({
        deviceId: hop.device.id,
        deviceName: hop.device.name,
        incomingLinkId: hop.link.id,
        outgoingLinkId: nextLink,
        action: 'SwitchForward',
        costAccumulated,
        note: `L2 switch ${hop.device.name} forwards frame toward gateway ${srcGw.router.name}.`,
      });
    }
  }

  if (!dstGw.router) {
    hops.push({
      deviceId: srcGw.router.id,
      deviceName: srcGw.router.name,
      incomingLinkId: pathLinkIds[pathLinkIds.length - 1] ?? null,
      outgoingLinkId: null,
      action: 'Drop',
      costAccumulated,
      note: `Destination ${dstDevice.name} is disconnected from any gateway router.`,
    });
    return {
      delivered: false,
      sourceDeviceId,
      targetDeviceId,
      sourceIp: srcIp,
      targetIp: dstIp,
      totalCost: costAccumulated,
      hops,
      pathDeviceIds,
      pathLinkIds,
      reason: `Unreachable: Destination ${dstDevice.name} has no active gateway router.`,
    };
  }

  // Router-to-router OSPF forwarding
  if (srcGw.router.id !== dstGw.router.id) {
    const dstIface = dstDevice.interfaces.find((i) => i.ip);
    const dstSubnet = dstIface
      ? ipToSubnetCidr(dstIface.ip, dstIface.prefixLen)
      : null;
    const srcTable = snapshot.routingTablesByRouter[srcGw.router.id] || [];
    const routeEntry =
      (dstSubnet && srcTable.find((e) => e.destinationSubnet === dstSubnet)) ||
      srcTable.find((e) => e.pathDeviceIds.includes(dstGw.router!.id));

    if (!routeEntry) {
      hops.push({
        deviceId: srcGw.router.id,
        deviceName: srcGw.router.name,
        incomingLinkId: pathLinkIds[pathLinkIds.length - 1] ?? null,
        outgoingLinkId: null,
        action: 'Drop',
        costAccumulated,
        note: `No OSPF route on ${srcGw.router.name} to ${dstGw.router.name} (${dstSubnet || dstIp}).`,
      });
      return {
        delivered: false,
        sourceDeviceId,
        targetDeviceId,
        sourceIp: srcIp,
        targetIp: dstIp,
        totalCost: costAccumulated,
        hops,
        pathDeviceIds,
        pathLinkIds,
        reason: `Network partitioned: No OSPF route from ${srcGw.router.name} to ${dstDevice.name}.`,
      };
    }

    // Walk computed router path
    for (let i = 0; i < routeEntry.pathDeviceIds.length - 1; i++) {
      const rCurr = deviceMap.get(routeEntry.pathDeviceIds[i])!;
      const rNext = deviceMap.get(routeEntry.pathDeviceIds[i + 1])!;
      const linkId = routeEntry.pathLinkIds[i];
      const link = activeLinks.find((l) => l.id === linkId);
      if (!link) {
        return {
          delivered: false,
          sourceDeviceId,
          targetDeviceId,
          sourceIp: srcIp,
          targetIp: dstIp,
          totalCost: costAccumulated,
          hops,
          pathDeviceIds,
          pathLinkIds,
          reason: `Link ${linkId} went down during forwarding.`,
        };
      }
      hops.push({
        deviceId: rCurr.id,
        deviceName: rCurr.name,
        incomingLinkId: pathLinkIds[pathLinkIds.length - 1] ?? null,
        outgoingLinkId: link.id,
        action: 'RouteLookup',
        nextHopName: rNext.name,
        costAccumulated,
        note: `${rCurr.name} routes packet to ${rNext.name} (link cost ${link.cost}).`,
      });
      costAccumulated += link.cost;
      pathDeviceIds.push(rNext.id);
      pathLinkIds.push(link.id);
    }
  }

  // Traverse from dstGw.router -> switch(es) -> dstDevice
  const reverseDstHops = [...dstGw.hopsToRouter].reverse();
  // reverseDstHops[0] is [dstGw.router, linkToSwitch], etc., ending at dstDevice
  // Wait: dstGw.hopsToRouter goes from dstDevice -> ... -> dstGw.router.
  // So walking backwards from dstGw.router to dstDevice uses links in reverse order:
  for (let i = dstGw.hopsToRouter.length - 1; i >= 0; i--) {
    const hop = dstGw.hopsToRouter[i];
    const nextDeviceId = i === 0 ? dstDevice.id : dstGw.hopsToRouter[i - 1].device.id;
    const nextDevice = deviceMap.get(nextDeviceId)!;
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
        note: `Packet delivered to ${dstDevice.name} (${dstIp}) with total OSPF path cost ${costAccumulated}.`,
      });
    } else {
      hops.push({
        deviceId: nextDevice.id,
        deviceName: nextDevice.name,
        incomingLinkId: hop.link.id,
        outgoingLinkId: dstGw.hopsToRouter[i - 1].link.id,
        action: 'SwitchForward',
        costAccumulated,
        note: `L2 switch ${nextDevice.name} forwards frame to ${dstDevice.name}.`,
      });
    }
  }
  void reverseDstHops;

  // If destination itself was a router
  if (dstDevice.id === dstGw.router.id) {
    hops.push({
      deviceId: dstDevice.id,
      deviceName: dstDevice.name,
      incomingLinkId: pathLinkIds[pathLinkIds.length - 1] ?? null,
      outgoingLinkId: null,
      action: 'Deliver',
      costAccumulated,
      note: `Packet delivered to router ${dstDevice.name} (${dstIp}) with total cost ${costAccumulated}.`,
    });
  }

  return {
    delivered: true,
    sourceDeviceId,
    targetDeviceId,
    sourceIp: srcIp,
    targetIp: dstIp,
    totalCost: costAccumulated,
    hops,
    pathDeviceIds,
    pathLinkIds,
    reason: `Delivered to ${dstDevice.name} (${dstIp}) via ${pathDeviceIds.length - 1} hops (total cost ${costAccumulated}).`,
  };
}
