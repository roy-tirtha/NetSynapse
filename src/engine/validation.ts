import { isValidIpv4, prefixToMask, sameSubnet } from './ipUtils';
import { Device, NetworkLink, NetworkTopology, ValidationIssue } from './types';

export function findAttachedRouter(
  deviceId: string,
  topology: NetworkTopology,
  activeLinks: NetworkLink[]
): { router: Device | null; routerInterfaceId: string | null } {
  const deviceMap = new Map(topology.devices.map((d) => [d.id, d]));
  const start = deviceMap.get(deviceId);
  if (!start) return { router: null, routerInterfaceId: null };
  if (start.type === 'router') return { router: start, routerInterfaceId: null };

  const queue: string[] = [start.id];
  const visited = new Set<string>([start.id]);

  while (queue.length > 0) {
    const currId = queue.shift()!;
    for (const link of activeLinks) {
      const peerId =
        link.sourceDeviceId === currId
          ? link.targetDeviceId
          : link.targetDeviceId === currId
            ? link.sourceDeviceId
            : null;
      if (!peerId || visited.has(peerId)) continue;
      visited.add(peerId);
      const peer = deviceMap.get(peerId);
      if (!peer) continue;
      if (peer.type === 'router') {
        const routerIfaceId =
          link.sourceDeviceId === peer.id ? link.sourceInterfaceId : link.targetInterfaceId;
        return { router: peer, routerInterfaceId: routerIfaceId };
      }
      if (peer.type === 'switch') {
        queue.push(peer.id);
      }
    }
  }

  return { router: null, routerInterfaceId: null };
}

export function validateTopology(topology: NetworkTopology): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const routerIds = new Map<string, Device>();
  const ipMap = new Map<string, Device>();
  const deviceMap = new Map(topology.devices.map((d) => [d.id, d]));
  const linkMap = new Map(topology.links.map((l) => [l.id, l]));
  const activeLinks = topology.links.filter((l) => l.enabled);

  for (const device of topology.devices) {
    if (device.type === 'router') {
      if (device.ospfEnabled !== false) {
        if (!device.routerId || !isValidIpv4(device.routerId)) {
          issues.push({
            severity: 'error',
            blocking: true,
            deviceId: device.id,
            message: `Router ${device.name} has OSPF enabled but an invalid or missing Router ID.`,
          });
        } else if (routerIds.has(device.routerId)) {
          issues.push({
            severity: 'error',
            blocking: true,
            deviceId: device.id,
            message: `Duplicate OSPF Router ID ${device.routerId} on ${device.name} and ${routerIds.get(device.routerId)!.name}.`,
          });
        } else {
          routerIds.set(device.routerId, device);
        }
      } else {
        issues.push({
          severity: 'warning',
          blocking: false,
          deviceId: device.id,
          message: `OSPF is disabled on ${device.name}; it will not exchange LSAs or learn remote OSPF routes.`,
        });
      }
    }

    for (const iface of device.interfaces) {
      if (!Number.isInteger(iface.prefixLen) || iface.prefixLen < 0 || iface.prefixLen > 32) {
        issues.push({
          severity: 'error',
          blocking: true,
          deviceId: device.id,
          message: `${device.name} interface ${iface.name} has invalid prefix /${iface.prefixLen}.`,
        });
      } else if (iface.subnetMask && iface.subnetMask !== prefixToMask(iface.prefixLen)) {
        issues.push({
          severity: 'error',
          blocking: true,
          deviceId: device.id,
          message: `${device.name} interface ${iface.name} subnet mask ${iface.subnetMask} does not match /${iface.prefixLen}.`,
        });
      }

      if (iface.ip && iface.ip.trim()) {
        if (!isValidIpv4(iface.ip)) {
          issues.push({
            severity: 'error',
            blocking: true,
            deviceId: device.id,
            message: `${device.name} interface ${iface.name} has invalid IPv4 address "${iface.ip}".`,
          });
        } else if (ipMap.has(iface.ip)) {
          issues.push({
            severity: 'error',
            blocking: true,
            deviceId: device.id,
            message: `Duplicate IP address ${iface.ip} on ${device.name} and ${ipMap.get(iface.ip)!.name}.`,
          });
        } else {
          ipMap.set(iface.ip, device);
        }
      } else if (device.type === 'pc' || device.type === 'server') {
        issues.push({
          severity: 'error',
          blocking: true,
          deviceId: device.id,
          message: `Endpoint ${device.name} has no IPv4 address configured on ${iface.name}.`,
        });
      }

      if (iface.linkId && !linkMap.has(iface.linkId)) {
        issues.push({
          severity: 'error',
          blocking: true,
          deviceId: device.id,
          message: `${device.name} interface ${iface.name} references missing link ${iface.linkId}.`,
        });
      }

      if (iface.cost < 1 || !Number.isFinite(iface.cost)) {
        issues.push({
          severity: 'error',
          blocking: true,
          deviceId: device.id,
          message: `${device.name} interface ${iface.name} has invalid cost (${iface.cost}).`,
        });
      }
    }

    // Validate endpoint default gateway and subnet compatibility with attached router
    if (device.type === 'pc' || device.type === 'server') {
      const primaryIface = device.interfaces[0];
      const gw = device.defaultGateway?.trim();
      const attached = findAttachedRouter(device.id, topology, activeLinks);

      if (attached.router && attached.routerInterfaceId) {
        const rIface = attached.router.interfaces.find(
          (i) => i.id === attached.routerInterfaceId
        );
        if (!gw || !isValidIpv4(gw)) {
          issues.push({
            severity: 'error',
            blocking: true,
            deviceId: device.id,
            message: `${device.name} is missing a valid Default Gateway IP for L3 routing.`,
          });
        } else if (rIface && rIface.ip && gw !== rIface.ip) {
          issues.push({
            severity: 'error',
            blocking: true,
            deviceId: device.id,
            message: `${device.name} gateway ${gw} does not match attached router ${attached.router.name} interface IP (${rIface.ip}).`,
          });
        }

        if (
          primaryIface &&
          isValidIpv4(primaryIface.ip) &&
          rIface &&
          isValidIpv4(rIface.ip) &&
          !sameSubnet(primaryIface.ip, primaryIface.prefixLen, rIface.ip, rIface.prefixLen)
        ) {
          issues.push({
            severity: 'error',
            blocking: true,
            deviceId: device.id,
            message: `${device.name} (${primaryIface.ip}/${primaryIface.prefixLen}) is in an incompatible subnet with gateway ${attached.router.name} (${rIface.ip}/${rIface.prefixLen}).`,
          });
        }
      } else if (gw && !isValidIpv4(gw)) {
        issues.push({
          severity: 'error',
          blocking: true,
          deviceId: device.id,
          message: `${device.name} has invalid Default Gateway "${gw}".`,
        });
      }
    }
  }

  for (const link of topology.links) {
    const src = deviceMap.get(link.sourceDeviceId);
    const dst = deviceMap.get(link.targetDeviceId);
    if (!src || !dst) {
      issues.push({
        severity: 'error',
        blocking: true,
        linkId: link.id,
        message: `Link ${link.id} references a missing device.`,
      });
      continue;
    }

    if (link.sourceDeviceId === link.targetDeviceId) {
      issues.push({
        severity: 'error',
        blocking: true,
        linkId: link.id,
        message: `Link ${link.id} cannot connect ${src.name} to itself.`,
      });
    }

    const srcIf = src.interfaces.find((i) => i.id === link.sourceInterfaceId);
    const dstIf = dst.interfaces.find((i) => i.id === link.targetInterfaceId);
    if (!srcIf || !dstIf) {
      issues.push({
        severity: 'error',
        blocking: true,
        linkId: link.id,
        message: `Link between ${src.name} and ${dst.name} references a missing interface.`,
      });
    } else if (src.type === 'router' && dst.type === 'router') {
      if (
        isValidIpv4(srcIf.ip) &&
        isValidIpv4(dstIf.ip) &&
        !sameSubnet(srcIf.ip, srcIf.prefixLen, dstIf.ip, dstIf.prefixLen)
      ) {
        issues.push({
          severity: 'error',
          blocking: true,
          linkId: link.id,
          message: `P2P link ${src.name} (${srcIf.ip}/${srcIf.prefixLen}) ↔ ${dst.name} (${dstIf.ip}/${dstIf.prefixLen}) has incompatible subnets.`,
        });
      }
    }

    if (link.cost <= 0 || !Number.isFinite(link.cost)) {
      issues.push({
        severity: 'error',
        blocking: true,
        linkId: link.id,
        message: `Link ${src.name} ↔ ${dst.name} has invalid OSPF cost (${link.cost}). Cost must be >= 1.`,
      });
    }

    if (!link.enabled) {
      issues.push({
        severity: 'warning',
        blocking: false,
        linkId: link.id,
        message: `Link between ${src.name} and ${dst.name} is administratively down.`,
      });
    }
  }

  return issues;
}
