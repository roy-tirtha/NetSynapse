export type DeviceType = 'router' | 'switch' | 'pc' | 'server';

export interface InterfaceConfig {
  id: string;
  name: string;
  ip: string;
  subnetMask: string;
  prefixLen: number;
  ospfEnabled: boolean;
  cost: number;
  linkId?: string;
}

export interface Department {
  id: string;
  name: string;
  subnet: string;
  color: string;
}

export interface Device {
  id: string;
  name: string;
  type: DeviceType;
  departmentId: string;
  x: number;
  y: number;
  routerId?: string;
  ospfEnabled?: boolean;
  areaId?: string;
  defaultGateway?: string;
  interfaces: InterfaceConfig[];
  notes?: string;
}

export interface NetworkLink {
  id: string;
  sourceDeviceId: string;
  sourceInterfaceId: string;
  targetDeviceId: string;
  targetInterfaceId: string;
  cost: number;
  bandwidthMbps: number;
  enabled: boolean;
  label?: string;
}

export interface NetworkTopology {
  id: string;
  name: string;
  departments: Department[];
  devices: Device[];
  links: NetworkLink[];
}

export type NeighborState =
  | 'Down'
  | 'Init'
  | '2-Way'
  | 'ExStart'
  | 'Exchange'
  | 'Loading'
  | 'Full';

export interface OspfNeighbor {
  routerId: string;
  deviceId: string;
  deviceName: string;
  interfaceName: string;
  state: NeighborState;
  cost: number;
  linkId: string;
}

export interface LsaLinkRecord {
  targetRouterId: string;
  targetDeviceId: string;
  targetDeviceName: string;
  cost: number;
  linkId: string;
}

export interface LsaStubSubnet {
  subnet: string;
  cost: number;
  departmentName: string;
}

export interface LsaEntry {
  lsaId: string;
  advertisingRouterId: string;
  advertisingDeviceId: string;
  advertisingDeviceName: string;
  sequenceNumber: number;
  areaId: string;
  links: LsaLinkRecord[];
  stubSubnets: LsaStubSubnet[];
}

export interface SpfCandidate {
  routerId: string;
  deviceId: string;
  deviceName: string;
  cost: number;
  nextHopDeviceId: string | null;
  viaLinkId: string | null;
}

export interface SpfTreeEdge {
  fromDeviceId: string;
  toDeviceId: string;
  linkId: string;
  cost: number;
}

export interface SpfStep {
  stepIndex: number;
  currentRouterId: string;
  currentDeviceId: string;
  currentDeviceName: string;
  tentative: SpfCandidate[];
  visited: string[];
  treeEdges: SpfTreeEdge[];
  description: string;
}

export interface RoutingTableEntry {
  destinationSubnet: string;
  destinationName: string;
  nextHopIp: string;
  nextHopDeviceId: string | null;
  nextHopDeviceName: string;
  outInterface: string;
  cost: number;
  protocol: 'Connected' | 'OSPF';
  pathDeviceIds: string[];
  pathLinkIds: string[];
}

export type OspfPacketType =
  | 'Hello'
  | 'DBD'
  | 'LSR'
  | 'LSU'
  | 'LSAck'
  | 'ICMP/Data';

export type SimulationPhase =
  | 'Initial'
  | 'Discovery'
  | 'Adjacency'
  | 'DatabaseSync'
  | 'SPF'
  | 'Routing'
  | 'Data'
  | 'Failure'
  | 'Recovery';

export interface SimulationEvent {
  id: string;
  step: number;
  timestampMs: number;
  phase: SimulationPhase;
  packetType?: OspfPacketType;
  sourceDeviceId: string;
  targetDeviceId: string;
  linkId?: string;
  title: string;
  detail: string;
}

export interface ProtocolStateFrame {
  stepIndex: number;
  timestampMs: number;
  neighborsByRouter: Record<string, OspfNeighbor[]>;
  lsdbByRouter: Record<string, LsaEntry[]>;
  spfStepsByRouter: Record<string, SpfStep[]>;
  spfComputedRouters: string[];
  routingTablesByRouter: Record<string, RoutingTableEntry[]>;
  failedLinkIds: string[];
}

export interface PacketTraceHop {
  deviceId: string;
  deviceName: string;
  incomingLinkId: string | null;
  outgoingLinkId: string | null;
  action: 'Originate' | 'SwitchForward' | 'RouteLookup' | 'Deliver' | 'Drop';
  nextHopName?: string;
  costAccumulated: number;
  hopCount: number;
  note: string;
}

export interface PacketTransmissionResult {
  delivered: boolean;
  sourceDeviceId: string;
  targetDeviceId: string;
  sourceIp: string;
  targetIp: string;
  totalCost: number;
  hopCount: number;
  hops: PacketTraceHop[];
  pathDeviceIds: string[];
  pathLinkIds: string[];
  reason: string;
  failureCategory?:
    | 'validation'
    | 'gateway'
    | 'subnet-mismatch'
    | 'no-route'
    | 'link-down'
    | 'disconnected';
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  blocking: boolean;
  deviceId?: string;
  linkId?: string;
  message: string;
}

export interface SimulationSnapshot {
  neighborsByRouter: Record<string, OspfNeighbor[]>;
  lsdb: LsaEntry[];
  lsdbByRouter: Record<string, LsaEntry[]>;
  spfStepsByRouter: Record<string, SpfStep[]>;
  routingTablesByRouter: Record<string, RoutingTableEntry[]>;
  events: SimulationEvent[];
  frames: ProtocolStateFrame[];
  validationIssues: ValidationIssue[];
}
