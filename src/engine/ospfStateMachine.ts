import { ipToSubnetCidr, isValidIpv4 } from './ipUtils';
import {
  Device,
  LsaEntry,
  NeighborState,
  NetworkLink,
  NetworkTopology,
  OspfNeighbor,
  ProtocolStateFrame,
  RoutingTableEntry,
  SimulationEvent,
  SimulationSnapshot,
  SpfCandidate,
  SpfStep,
  SpfTreeEdge,
} from './types';
import { validateTopology } from './validation';

function cloneNeighbors(
  src: Record<string, OspfNeighbor[]>
): Record<string, OspfNeighbor[]> {
  const out: Record<string, OspfNeighbor[]> = {};
  for (const [k, list] of Object.entries(src)) {
    out[k] = list.map((n) => ({ ...n }));
  }
  return out;
}

function cloneLsdbByRouter(
  src: Record<string, LsaEntry[]>
): Record<string, LsaEntry[]> {
  const out: Record<string, LsaEntry[]> = {};
  for (const [k, list] of Object.entries(src)) {
    out[k] = list.map((lsa) => ({
      ...lsa,
      links: lsa.links.map((l) => ({ ...l })),
      stubSubnets: lsa.stubSubnets.map((s) => ({ ...s })),
    }));
  }
  return out;
}

function cloneRoutingTables(
  src: Record<string, RoutingTableEntry[]>
): Record<string, RoutingTableEntry[]> {
  const out: Record<string, RoutingTableEntry[]> = {};
  for (const [k, list] of Object.entries(src)) {
    out[k] = list.map((r) => ({
      ...r,
      pathDeviceIds: [...r.pathDeviceIds],
      pathLinkIds: [...r.pathLinkIds],
    }));
  }
  return out;
}

function cloneSpfSteps(
  src: Record<string, SpfStep[]>
): Record<string, SpfStep[]> {
  const out: Record<string, SpfStep[]> = {};
  for (const [k, list] of Object.entries(src)) {
    out[k] = list.map((s) => ({
      ...s,
      tentative: s.tentative.map((c) => ({ ...c })),
      visited: [...s.visited],
      treeEdges: s.treeEdges.map((e) => ({ ...e })),
    }));
  }
  return out;
}

export function findConnectedLanSubnetsForRouter(
  router: Device,
  topology: NetworkTopology,
  activeLinks: NetworkLink[]
): {
  subnet: string;
  outInterface: string;
  cost: number;
  departmentName: string;
  pathDeviceIds: string[];
  pathLinkIds: string[];
}[] {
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
    if (!iface.ip || !isValidIpv4(iface.ip) || iface.prefixLen >= 30 || !iface.linkId) {
      continue;
    }
    const link = activeLinks.find((l) => l.id === iface.linkId);
    if (!link) continue;
    const peerId =
      link.sourceDeviceId === router.id ? link.targetDeviceId : link.sourceDeviceId;
    const peer = deviceMap.get(peerId);
    if (!peer || peer.type === 'router') continue;

    const subnet = ipToSubnetCidr(iface.ip, iface.prefixLen);
    if (seenSubnets.has(subnet)) continue;
    seenSubnets.add(subnet);

    const dept = deptMap.get(router.departmentId);
    results.push({
      subnet,
      outInterface: iface.name,
      cost: iface.cost || 1,
      departmentName: dept ? dept.name : router.name,
      pathDeviceIds: [router.id, peer.id],
      pathLinkIds: [link.id],
    });
  }

  return results;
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

export function runDijkstraSpf(
  rootRouter: Device,
  ospfRouters: Device[],
  lsdb: LsaEntry[]
): {
  steps: SpfStep[];
  bestPaths: Map<
    string,
    {
      cost: number;
      nextHopDeviceId: string | null;
      viaLinkId: string | null;
      pathDeviceIds: string[];
      pathLinkIds: string[];
    }
  >;
} {
  const lsaByDeviceId = new Map(lsdb.map((l) => [l.advertisingDeviceId, l]));
  const knownRouterIds = Array.from(
    new Set([rootRouter.id, ...lsdb.map((l) => l.advertisingDeviceId)])
  );
  const routerById = new Map(
    ospfRouters.filter((r) => knownRouterIds.includes(r.id)).map((r) => [r.id, r])
  );

  const dist = new Map<string, number>();
  const parent = new Map<string, { prevDeviceId: string; linkId: string } | null>();
  const visited = new Set<string>();
  const steps: SpfStep[] = [];
  const treeEdges: SpfTreeEdge[] = [];

  for (const id of routerById.keys()) {
    dist.set(id, id === rootRouter.id ? 0 : Infinity);
    parent.set(id, null);
  }

  let stepIndex = 0;

  while (visited.size < routerById.size) {
    let currentId: string | null = null;
    let bestDist = Infinity;
    for (const [id, r] of routerById.entries()) {
      if (visited.has(id)) continue;
      const d = dist.get(id) ?? Infinity;
      if (
        d < bestDist ||
        (d === bestDist &&
          currentId !== null &&
          (r.routerId ?? r.id) < (routerById.get(currentId)?.routerId ?? currentId))
      ) {
        bestDist = d;
        currentId = id;
      }
    }

    if (currentId === null || bestDist === Infinity) break;

    visited.add(currentId);
    const currentRouter = routerById.get(currentId)!;
    const pInfo = parent.get(currentId);
    if (pInfo) {
      const linkCost = dist.get(currentId)! - dist.get(pInfo.prevDeviceId)!;
      treeEdges.push({
        fromDeviceId: pInfo.prevDeviceId,
        toDeviceId: currentId,
        linkId: pInfo.linkId,
        cost: linkCost,
      });
    }

    const lsa = lsaByDeviceId.get(currentId);
    if (lsa) {
      for (const adj of lsa.links) {
        if (!routerById.has(adj.targetDeviceId) || visited.has(adj.targetDeviceId)) {
          continue;
        }
        const alt = bestDist + adj.cost;
        const prevBest = dist.get(adj.targetDeviceId) ?? Infinity;
        if (alt < prevBest) {
          dist.set(adj.targetDeviceId, alt);
          parent.set(adj.targetDeviceId, {
            prevDeviceId: currentId,
            linkId: adj.linkId,
          });
        }
      }
    }

    const tentative: SpfCandidate[] = Array.from(routerById.values())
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
    {
      cost: number;
      nextHopDeviceId: string | null;
      viaLinkId: string | null;
      pathDeviceIds: string[];
      pathLinkIds: string[];
    }
  >();

  for (const id of routerById.keys()) {
    const d = dist.get(id) ?? Infinity;
    if (d < Infinity) {
      const pathInfo = reconstructPath(rootRouter.id, id, parent);
      bestPaths.set(id, {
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

function buildConnectedRoutes(
  router: Device,
  topology: NetworkTopology,
  activeLinks: NetworkLink[]
): RoutingTableEntry[] {
  const lans = findConnectedLanSubnetsForRouter(router, topology, activeLinks);
  return lans.map((lan) => ({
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
  }));
}

function buildRouterLsa(
  router: Device,
  topology: NetworkTopology,
  activeLinks: NetworkLink[],
  ospfRouters: Device[],
  seqNum: number
): LsaEntry {
  const routerById = new Map(ospfRouters.map((r) => [r.id, r]));
  const connectedLans = findConnectedLanSubnetsForRouter(router, topology, activeLinks);
  const p2pLinks = activeLinks
    .filter(
      (l) =>
        (l.sourceDeviceId === router.id && routerById.has(l.targetDeviceId)) ||
        (l.targetDeviceId === router.id && routerById.has(l.sourceDeviceId))
    )
    .map((l) => {
      const peerId = l.sourceDeviceId === router.id ? l.targetDeviceId : l.sourceDeviceId;
      const peer = routerById.get(peerId)!;
      return {
        targetRouterId: peer.routerId || peer.id,
        targetDeviceId: peer.id,
        targetDeviceName: peer.name,
        cost: l.cost,
        linkId: l.id,
      };
    });

  return {
    lsaId: router.routerId || router.id,
    advertisingRouterId: router.routerId || router.id,
    advertisingDeviceId: router.id,
    advertisingDeviceName: router.name,
    sequenceNumber: seqNum,
    areaId: router.areaId || '0.0.0.0',
    links: p2pLinks,
    stubSubnets: connectedLans.map((lan) => ({
      subnet: lan.subnet,
      cost: lan.cost,
      departmentName: lan.departmentName,
    })),
  };
}

function installOspfRoutesForRouter(
  rootRouter: Device,
  ospfRouters: Device[],
  lsdbForRouter: LsaEntry[],
  topology: NetworkTopology,
  activeLinks: NetworkLink[]
): { steps: SpfStep[]; table: RoutingTableEntry[] } {
  const routerById = new Map(ospfRouters.map((r) => [r.id, r]));
  const { steps, bestPaths } = runDijkstraSpf(rootRouter, ospfRouters, lsdbForRouter);
  const table: RoutingTableEntry[] = buildConnectedRoutes(rootRouter, topology, activeLinks);

  const lsaByDeviceId = new Map(lsdbForRouter.map((l) => [l.advertisingDeviceId, l]));

  for (const [targetId, path] of bestPaths.entries()) {
    if (targetId === rootRouter.id) continue;
    if (!path.nextHopDeviceId || !path.viaLinkId) continue;

    const nextHopRouter = routerById.get(path.nextHopDeviceId);
    const viaLink = activeLinks.find((l) => l.id === path.viaLinkId);
    if (!nextHopRouter || !viaLink) continue;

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
    const targetLsa = lsaByDeviceId.get(targetId);

    for (const remoteLan of targetLsa?.stubSubnets || []) {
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

  return { steps, table };
}

function setNeighborPairState(
  neighborsByRouter: Record<string, OspfNeighbor[]>,
  rAId: string,
  rBId: string,
  linkId: string,
  state: NeighborState
) {
  const nA = neighborsByRouter[rAId]?.find((n) => n.linkId === linkId);
  if (nA) nA.state = state;
  const nB = neighborsByRouter[rBId]?.find((n) => n.linkId === linkId);
  if (nB) nB.state = state;
}

function mergeLsas(targetList: LsaEntry[], incoming: LsaEntry[]): LsaEntry[] {
  const map = new Map(targetList.map((l) => [l.advertisingDeviceId, l]));
  let changed = false;
  for (const lsa of incoming) {
    const existing = map.get(lsa.advertisingDeviceId);
    if (!existing || lsa.sequenceNumber > existing.sequenceNumber) {
      map.set(lsa.advertisingDeviceId, {
        ...lsa,
        links: lsa.links.map((lk) => ({ ...lk })),
        stubSubnets: lsa.stubSubnets.map((s) => ({ ...s })),
      });
      changed = true;
    }
  }
  return changed ? Array.from(map.values()) : targetList;
}

function findMissingLsas(receiverLsdb: LsaEntry[], senderLsdb: LsaEntry[]): LsaEntry[] {
  const recMap = new Map(receiverLsdb.map((l) => [l.advertisingDeviceId, l.sequenceNumber]));
  return senderLsdb.filter((s) => (recMap.get(s.advertisingDeviceId) ?? -1) < s.sequenceNumber);
}

export function computeSimulationSnapshot(
  topology: NetworkTopology,
  extraDisabledLinkIds: Set<string> = new Set(),
  lsaSequenceBase = 0x80000001
): SimulationSnapshot {
  const validationIssues = validateTopology(topology);
  const activeLinks = topology.links.filter(
    (l) => l.enabled && !extraDisabledLinkIds.has(l.id)
  );
  const ospfRouters = topology.devices.filter(
    (d) => d.type === 'router' && d.ospfEnabled !== false
  );
  const nonOspfRouters = topology.devices.filter(
    (d) => d.type === 'router' && d.ospfEnabled === false
  );
  const routerById = new Map(ospfRouters.map((r) => [r.id, r]));

  const neighborsByRouter: Record<string, OspfNeighbor[]> = {};
  const lsdbByRouter: Record<string, LsaEntry[]> = {};
  const spfStepsByRouter: Record<string, SpfStep[]> = {};
  const routingTablesByRouter: Record<string, RoutingTableEntry[]> = {};
  const spfComputedRouters = new Set<string>();

  for (const r of nonOspfRouters) {
    neighborsByRouter[r.id] = [];
    lsdbByRouter[r.id] = [];
    spfStepsByRouter[r.id] = [];
    routingTablesByRouter[r.id] = buildConnectedRoutes(r, topology, activeLinks);
  }

  for (const r of ospfRouters) {
    neighborsByRouter[r.id] = [];
    lsdbByRouter[r.id] = [buildRouterLsa(r, topology, activeLinks, ospfRouters, lsaSequenceBase)];
    spfStepsByRouter[r.id] = [];
    routingTablesByRouter[r.id] = buildConnectedRoutes(r, topology, activeLinks);
  }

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
      state: 'Down',
      cost: link.cost,
      linkId: link.id,
    });
    neighborsByRouter[rB.id].push({
      routerId: rA.routerId || rA.id,
      deviceId: rA.id,
      deviceName: rA.name,
      interfaceName: ifB?.name || 'Eth',
      state: 'Down',
      cost: link.cost,
      linkId: link.id,
    });
  }

  const events: SimulationEvent[] = [];
  const frames: ProtocolStateFrame[] = [];
  let stepCounter = 1;
  let timeMs = 0;

  const pushFrame = (
    phase: SimulationEvent['phase'],
    sourceDeviceId: string,
    targetDeviceId: string,
    title: string,
    detail: string,
    packetType?: SimulationEvent['packetType'],
    linkId?: string
  ) => {
    const idx = stepCounter - 1;
    events.push({
      id: `ev-${stepCounter}-${phase.toLowerCase()}`,
      step: stepCounter++,
      timestampMs: timeMs,
      phase,
      packetType,
      sourceDeviceId,
      targetDeviceId,
      linkId,
      title,
      detail,
    });
    frames.push({
      stepIndex: idx,
      timestampMs: timeMs,
      neighborsByRouter: cloneNeighbors(neighborsByRouter),
      lsdbByRouter: cloneLsdbByRouter(lsdbByRouter),
      spfStepsByRouter: cloneSpfSteps(spfStepsByRouter),
      spfComputedRouters: Array.from(spfComputedRouters),
      routingTablesByRouter: cloneRoutingTables(routingTablesByRouter),
      failedLinkIds: Array.from(extraDisabledLinkIds),
    });
  };

  // Frame 0: Initial Pre-Convergence State
  if (ospfRouters.length > 0) {
    pushFrame(
      'Initial',
      ospfRouters[0].id,
      ospfRouters[0].id,
      'Initial Network State',
      'Routers booted with local Connected LAN routes and self-originated Router-LSAs. OSPF neighbors are Down.'
    );
  }

  // 1. Hello Exchange: Down -> Init -> 2-Way
  for (const link of routerLinks) {
    const rA = routerById.get(link.sourceDeviceId)!;
    const rB = routerById.get(link.targetDeviceId)!;
    timeMs += 100;
    setNeighborPairState(neighborsByRouter, rA.id, rB.id, link.id, 'Init');
    pushFrame(
      'Discovery',
      rA.id,
      rB.id,
      `Hello Sent: ${rA.name} → ${rB.name}`,
      `${rA.name} sends Hello on Area 0.0.0.0; ${rB.name} enters Init state.`,
      'Hello',
      link.id
    );

    timeMs += 80;
    setNeighborPairState(neighborsByRouter, rA.id, rB.id, link.id, '2-Way');
    pushFrame(
      'Discovery',
      rB.id,
      rA.id,
      `2-Way Reached: ${rB.name} ↔ ${rA.name}`,
      `${rB.name} replies with Hello listing ${rA.routerId}; bidirectional 2-Way visibility established.`,
      'Hello',
      link.id
    );
  }

  // 2. Adjacency & LSDB Sync: ExStart -> Exchange (DBD) -> Loading (LSR/LSU/LSAck) -> Full
  // Repeat flooding rounds if multi-hop mesh needs transit LSAs to propagate
  for (const link of routerLinks) {
    const rA = routerById.get(link.sourceDeviceId)!;
    const rB = routerById.get(link.targetDeviceId)!;

    timeMs += 90;
    setNeighborPairState(neighborsByRouter, rA.id, rB.id, link.id, 'ExStart');
    pushFrame(
      'Adjacency',
      rA.id,
      rB.id,
      `ExStart: ${rA.name} ↔ ${rB.name}`,
      `${rA.name} and ${rB.name} negotiate Master/Slave roles for database synchronization.`,
      'DBD',
      link.id
    );

    timeMs += 90;
    setNeighborPairState(neighborsByRouter, rA.id, rB.id, link.id, 'Exchange');
    pushFrame(
      'DatabaseSync',
      rA.id,
      rB.id,
      `DBD Exchange: ${rA.name} ↔ ${rB.name}`,
      `${rA.name} and ${rB.name} exchange Database Description (DBD) LSA headers.`,
      'DBD',
      link.id
    );

    const missingForB = findMissingLsas(lsdbByRouter[rB.id], lsdbByRouter[rA.id]);
    const missingForA = findMissingLsas(lsdbByRouter[rA.id], lsdbByRouter[rB.id]);

    if (missingForB.length > 0 || missingForA.length > 0) {
      timeMs += 90;
      setNeighborPairState(neighborsByRouter, rA.id, rB.id, link.id, 'Loading');
      pushFrame(
        'DatabaseSync',
        rB.id,
        rA.id,
        `LSR Request: ${rB.name} → ${rA.name}`,
        `${rB.name} requests ${missingForB.length || missingForA.length} missing Router-LSA(s) identified in DBD.`,
        'LSR',
        link.id
      );

      timeMs += 90;
      lsdbByRouter[rB.id] = mergeLsas(lsdbByRouter[rB.id], lsdbByRouter[rA.id]);
      lsdbByRouter[rA.id] = mergeLsas(lsdbByRouter[rA.id], lsdbByRouter[rB.id]);
      pushFrame(
        'DatabaseSync',
        rA.id,
        rB.id,
        `LSU Flood: ${rA.name} ↔ ${rB.name}`,
        `Link State Update (LSU) delivers the missing Router-LSAs into each peer's LSDB.`,
        'LSU',
        link.id
      );

      timeMs += 70;
      setNeighborPairState(neighborsByRouter, rA.id, rB.id, link.id, 'Full');
      pushFrame(
        'DatabaseSync',
        rB.id,
        rA.id,
        `LSAck & Full: ${rB.name} ↔ ${rA.name}`,
        `LSAck confirms receipt; ${rA.name} ↔ ${rB.name} reaches Full adjacency.`,
        'LSAck',
        link.id
      );
    } else {
      timeMs += 70;
      setNeighborPairState(neighborsByRouter, rA.id, rB.id, link.id, 'Full');
      pushFrame(
        'Adjacency',
        rB.id,
        rA.id,
        `Full Adjacency (No LSR Needed): ${rA.name} ↔ ${rB.name}`,
        `DBD summaries match; no LSAs missing, so adjacency transitions directly to Full.`,
        'LSAck',
        link.id
      );
    }
  }

  // Ensure transitive LSDB synchronization across multi-hop connected components
  let propagated = true;
  let guard = 0;
  while (propagated && guard++ < ospfRouters.length) {
    propagated = false;
    for (const link of routerLinks) {
      const rA = routerById.get(link.sourceDeviceId)!;
      const rB = routerById.get(link.targetDeviceId)!;
      const missingB = findMissingLsas(lsdbByRouter[rB.id], lsdbByRouter[rA.id]);
      const missingA = findMissingLsas(lsdbByRouter[rA.id], lsdbByRouter[rB.id]);
      if (missingB.length > 0 || missingA.length > 0) {
        lsdbByRouter[rB.id] = mergeLsas(lsdbByRouter[rB.id], lsdbByRouter[rA.id]);
        lsdbByRouter[rA.id] = mergeLsas(lsdbByRouter[rA.id], lsdbByRouter[rB.id]);
        propagated = true;
        timeMs += 70;
        pushFrame(
          'DatabaseSync',
          rA.id,
          rB.id,
          `LSU Transit Flood: ${rA.name} ↔ ${rB.name}`,
          `Flooded transitive Area 0 LSAs across ${rA.name} ↔ ${rB.name} (${lsdbByRouter[rB.id].length} LSAs in LSDB).`,
          'LSU',
          link.id
        );
      }
    }
  }

  // 3. SPF Calculation & Route Installation per router
  for (const rootRouter of ospfRouters) {
    const { steps, table } = installOspfRoutesForRouter(
      rootRouter,
      ospfRouters,
      lsdbByRouter[rootRouter.id],
      topology,
      activeLinks
    );
    spfStepsByRouter[rootRouter.id] = steps;
    spfComputedRouters.add(rootRouter.id);
    timeMs += 80;
    pushFrame(
      'SPF',
      rootRouter.id,
      rootRouter.id,
      `SPF Computed: ${rootRouter.name}`,
      `${rootRouter.name} runs Dijkstra SPF over its ${lsdbByRouter[rootRouter.id].length}-LSA LSDB.`
    );

    routingTablesByRouter[rootRouter.id] = table;
    timeMs += 60;
    pushFrame(
      'Routing',
      rootRouter.id,
      rootRouter.id,
      `Routes Installed: ${rootRouter.name}`,
      `${rootRouter.name} installs ${table.length} route(s) (${table.filter((r) => r.protocol === 'OSPF').length} OSPF).`
    );
  }

  const unionLsdbMap = new Map<string, LsaEntry>();
  for (const r of ospfRouters) {
    for (const lsa of lsdbByRouter[r.id]) {
      unionLsdbMap.set(lsa.advertisingDeviceId, lsa);
    }
  }

  return {
    neighborsByRouter,
    lsdb: Array.from(unionLsdbMap.values()),
    lsdbByRouter,
    spfStepsByRouter,
    routingTablesByRouter,
    events,
    frames,
    validationIssues,
  };
}

export function appendTopologyChangeFrames(
  topology: NetworkTopology,
  prevEvents: SimulationEvent[],
  prevFrames: ProtocolStateFrame[],
  changedLinkId: string,
  nextFailedLinkIds: Set<string>,
  becomingDown: boolean,
  seqNumber: number
): { events: SimulationEvent[]; frames: ProtocolStateFrame[] } {
  const link = topology.links.find((l) => l.id === changedLinkId);
  if (!link) return { events: prevEvents, frames: prevFrames };

  const activeLinks = topology.links.filter(
    (l) => l.enabled && !nextFailedLinkIds.has(l.id)
  );
  const ospfRouters = topology.devices.filter(
    (d) => d.type === 'router' && d.ospfEnabled !== false
  );
  const routerById = new Map(ospfRouters.map((r) => [r.id, r]));

  const lastFrame = prevFrames[prevFrames.length - 1];
  const lastEvent = prevEvents[prevEvents.length - 1];
  let stepCounter = (lastEvent?.step || 0) + 1;
  let timeMs = (lastEvent?.timestampMs || 0) + 120;

  const neighborsByRouter = cloneNeighbors(lastFrame?.neighborsByRouter || {});
  const lsdbByRouter = cloneLsdbByRouter(lastFrame?.lsdbByRouter || {});
  const spfStepsByRouter = cloneSpfSteps(lastFrame?.spfStepsByRouter || {});
  const routingTablesByRouter = cloneRoutingTables(
    lastFrame?.routingTablesByRouter || {}
  );
  const spfComputedRouters = new Set<string>(lastFrame?.spfComputedRouters || []);

  // Update neighbors on changed link
  const rA = routerById.get(link.sourceDeviceId);
  const rB = routerById.get(link.targetDeviceId);
  const sName =
    topology.devices.find((d) => d.id === link.sourceDeviceId)?.name ||
    link.sourceDeviceId;
  const tName =
    topology.devices.find((d) => d.id === link.targetDeviceId)?.name ||
    link.targetDeviceId;

  if (rA && rB) {
    if (becomingDown) {
      neighborsByRouter[rA.id] = (neighborsByRouter[rA.id] || []).filter(
        (n) => n.linkId !== link.id
      );
      neighborsByRouter[rB.id] = (neighborsByRouter[rB.id] || []).filter(
        (n) => n.linkId !== link.id
      );
    } else {
      const ifA = rA.interfaces.find((i) => i.id === link.sourceInterfaceId);
      const ifB = rB.interfaces.find((i) => i.id === link.targetInterfaceId);
      if (!(neighborsByRouter[rA.id] || []).some((n) => n.linkId === link.id)) {
        neighborsByRouter[rA.id] = [
          ...(neighborsByRouter[rA.id] || []),
          {
            routerId: rB.routerId || rB.id,
            deviceId: rB.id,
            deviceName: rB.name,
            interfaceName: ifA?.name || 'Eth',
            state: 'Full',
            cost: link.cost,
            linkId: link.id,
          },
        ];
      }
      if (!(neighborsByRouter[rB.id] || []).some((n) => n.linkId === link.id)) {
        neighborsByRouter[rB.id] = [
          ...(neighborsByRouter[rB.id] || []),
          {
            routerId: rA.routerId || rA.id,
            deviceId: rA.id,
            deviceName: rA.name,
            interfaceName: ifB?.name || 'Eth',
            state: 'Full',
            cost: link.cost,
            linkId: link.id,
          },
        ];
      }
    }
  }

  // Recompute connected components of OSPF routers over activeLinks
  const routerLinks = activeLinks.filter(
    (l) => routerById.has(l.sourceDeviceId) && routerById.has(l.targetDeviceId)
  );

  // Each router originates its updated LSA; unreachable partitioned LSAs are withdrawn
  for (const r of ospfRouters) {
    const newLsa = buildRouterLsa(r, topology, activeLinks, ospfRouters, seqNumber);
    lsdbByRouter[r.id] = [newLsa];
  }

  // Flood updated LSAs only across active routerLinks (respects partitions!)
  let changed = true;
  let guard = 0;
  while (changed && guard++ < ospfRouters.length) {
    changed = false;
    for (const rl of routerLinks) {
      const a = rl.sourceDeviceId;
      const b = rl.targetDeviceId;
      const missB = findMissingLsas(lsdbByRouter[b] || [], lsdbByRouter[a] || []);
      const missA = findMissingLsas(lsdbByRouter[a] || [], lsdbByRouter[b] || []);
      if (missB.length > 0) {
        lsdbByRouter[b] = mergeLsas(lsdbByRouter[b] || [], missB);
        changed = true;
      }
      if (missA.length > 0) {
        lsdbByRouter[a] = mergeLsas(lsdbByRouter[a] || [], missA);
        changed = true;
      }
    }
  }

  // Recompute SPF & Routing Tables for all routers
  for (const r of ospfRouters) {
    const { steps, table } = installOspfRoutesForRouter(
      r,
      ospfRouters,
      lsdbByRouter[r.id] || [],
      topology,
      activeLinks
    );
    spfStepsByRouter[r.id] = steps;
    routingTablesByRouter[r.id] = table;
    spfComputedRouters.add(r.id);
  }

  for (const r of topology.devices.filter((d) => d.type === 'router' && d.ospfEnabled === false)) {
    routingTablesByRouter[r.id] = buildConnectedRoutes(r, topology, activeLinks);
  }

  const newEvent: SimulationEvent = {
    id: `ev-${becomingDown ? 'fail' : 'rec'}-${Date.now()}-${stepCounter}`,
    step: stepCounter,
    timestampMs: timeMs,
    phase: becomingDown ? 'Failure' : 'Recovery',
    sourceDeviceId: link.sourceDeviceId,
    targetDeviceId: link.targetDeviceId,
    linkId: link.id,
    title: becomingDown
      ? `Link Down: ${sName} ↔ ${tName}`
      : `Link Restored: ${sName} ↔ ${tName}`,
    detail: becomingDown
      ? `Link ${sName} ↔ ${tName} failed. Adjacency cleared, updated LSAs flooded, and SPF/routing tables recalculated.`
      : `Link ${sName} ↔ ${tName} restored. Adjacency re-established, LSAs flooded, and SPF reconverged.`,
  };

  const newFrame: ProtocolStateFrame = {
    stepIndex: prevFrames.length,
    timestampMs: timeMs,
    neighborsByRouter,
    lsdbByRouter,
    spfStepsByRouter,
    spfComputedRouters: Array.from(spfComputedRouters),
    routingTablesByRouter,
    failedLinkIds: Array.from(nextFailedLinkIds),
  };

  return {
    events: [...prevEvents, newEvent],
    frames: [...prevFrames, newFrame],
  };
}
