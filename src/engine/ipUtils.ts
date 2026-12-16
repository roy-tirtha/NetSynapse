import { RoutingTableEntry } from './types';

export function isValidIpv4(value: string): boolean {
  const parts = value.trim().split('.');
  return (
    parts.length === 4 &&
    parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) >= 0 && Number(part) <= 255)
  );
}

export function ipToInt(ip: string): number {
  const parts = ip.trim().split('.').map(Number);
  return (((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0);
}

export function intToIp(num: number): string {
  return [
    (num >>> 24) & 255,
    (num >>> 16) & 255,
    (num >>> 8) & 255,
    num & 255,
  ].join('.');
}

export function prefixToMask(prefixLen: number): string {
  if (!Number.isInteger(prefixLen) || prefixLen < 0 || prefixLen > 32) {
    return '255.255.255.0';
  }
  const mask = prefixLen === 0 ? 0 : (0xffffffff << (32 - prefixLen)) >>> 0;
  return intToIp(mask);
}

export function ipToSubnetCidr(ip: string, prefixLen: number): string {
  if (!isValidIpv4(ip) || !Number.isInteger(prefixLen) || prefixLen < 0 || prefixLen > 32) {
    return `${ip}/${prefixLen}`;
  }
  const ipNum = ipToInt(ip);
  const mask = prefixLen === 0 ? 0 : (0xffffffff << (32 - prefixLen)) >>> 0;
  const net = (ipNum & mask) >>> 0;
  return `${intToIp(net)}/${prefixLen}`;
}

export function isIpInSubnet(ip: string, subnetCidr: string): boolean {
  const [netIp, prefixStr] = subnetCidr.split('/');
  const prefixLen = Number(prefixStr);
  if (!isValidIpv4(ip) || !isValidIpv4(netIp) || !Number.isInteger(prefixLen)) {
    return false;
  }
  return ipToSubnetCidr(ip, prefixLen) === ipToSubnetCidr(netIp, prefixLen);
}

export function sameSubnet(
  ipA: string,
  prefixA: number,
  ipB: string,
  prefixB: number
): boolean {
  if (!isValidIpv4(ipA) || !isValidIpv4(ipB)) return false;
  if (prefixA !== prefixB) return false;
  return ipToSubnetCidr(ipA, prefixA) === ipToSubnetCidr(ipB, prefixB);
}

export function longestPrefixMatch(
  dstIp: string,
  routingTable: RoutingTableEntry[]
): RoutingTableEntry | null {
  if (!isValidIpv4(dstIp)) return null;
  let best: RoutingTableEntry | null = null;
  let bestPrefix = -1;

  for (const entry of routingTable) {
    const [, prefixStr] = entry.destinationSubnet.split('/');
    const prefixLen = Number(prefixStr);
    if (!Number.isInteger(prefixLen)) continue;
    if (isIpInSubnet(dstIp, entry.destinationSubnet)) {
      if (
        prefixLen > bestPrefix ||
        (prefixLen === bestPrefix && best && entry.cost < best.cost)
      ) {
        best = entry;
        bestPrefix = prefixLen;
      }
    }
  }

  return best;
}
