export interface LearningChapter {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  summary: string;
  keyTakeaways: string[];
  focusDeviceId?: string;
  focusLinkId?: string;
  inspectorTab: 'overview' | 'neighbors' | 'lsdb' | 'spf' | 'routing';
  actionLabel: string;
  actionKind:
    | 'reset-enterprise'
    | 'focus-lan'
    | 'play-hello'
    | 'play-sync'
    | 'show-lsdb'
    | 'run-spf'
    | 'show-routing'
    | 'send-hr-fin'
    | 'fail-it-fin';
}

export const LEARNING_CHAPTERS: LearningChapter[] = [
  {
    id: 'mission',
    number: 1,
    title: 'Enterprise Mission',
    subtitle: '4-department connectivity & redundancy',
    summary:
      'Connect Human Resources, IT, Finance, and Sales across a resilient OSPF Area 0 backbone so any department can reach enterprise servers even if a backbone link fails.',
    keyTakeaways: [
      '4 departmental LANs: HR (10.10.1.0/24), IT (10.10.2.0/24), Finance (10.10.3.0/24), Sales (10.10.4.0/24).',
      'Redundant router mesh eliminates single points of failure.',
      'Dynamic OSPF routing replaces brittle static routes.',
    ],
    focusDeviceId: 'r-hr',
    inspectorTab: 'overview',
    actionLabel: 'Load Enterprise Topology',
    actionKind: 'reset-enterprise',
  },
  {
    id: 'addressing',
    number: 2,
    title: 'Architecture & IP Addressing',
    subtitle: 'LAN subnets & /30 backbone links',
    summary:
      'Each department uses a /24 LAN subnet behind a gateway router, while point-to-point router links use /30 transit subnets (172.16.x.x/30) and unique OSPF Router IDs.',
    keyTakeaways: [
      'R-HR (1.1.1.1), R-IT (2.2.2.2), R-FIN (3.3.3.3), R-SALES (4.4.4.4).',
      'L2 switches connect end hosts and servers to their gateway router.',
      'Link costs reflect bandwidth (10 for 1 Gbps, 20–25 for backup links).',
    ],
    focusDeviceId: 'r-it',
    inspectorTab: 'overview',
    actionLabel: 'Inspect R-IT Interfaces',
    actionKind: 'focus-lan',
  },
  {
    id: 'discovery',
    number: 3,
    title: 'OSPF Neighbor Discovery',
    subtitle: 'Hello packets on Area 0.0.0.0',
    summary:
      'Routers send OSPF Hello packets out active OSPF interfaces to discover directly connected peers and verify Area ID and Hello/Dead parameters.',
    keyTakeaways: [
      'Hello packets establish bidirectional visibility (Init → 2-Way).',
      'Each router discovers its directly attached backbone peers.',
    ],
    focusDeviceId: 'r-hr',
    inspectorTab: 'neighbors',
    actionLabel: 'Simulate Hello Discovery',
    actionKind: 'play-hello',
  },
  {
    id: 'adjacency',
    number: 4,
    title: 'Adjacency Formation',
    subtitle: 'ExStart, Exchange & Full state',
    summary:
      'Point-to-point backbone neighbors transition from 2-Way through ExStart and Exchange to Full adjacency without needing DR/BDR elections.',
    keyTakeaways: [
      'Simplified P2P links skip DR/BDR overhead.',
      'Full adjacency means both routers have synchronized topology knowledge.',
    ],
    focusDeviceId: 'r-hr',
    inspectorTab: 'neighbors',
    actionLabel: 'Inspect Full Adjacencies',
    actionKind: 'play-sync',
  },
  {
    id: 'lsdb',
    number: 5,
    title: 'LSDB Synchronization',
    subtitle: 'DBD, LSR, LSU & LSAck exchange',
    summary:
      'Routers exchange Database Description (DBD) summaries, request missing Router-LSAs (LSR), flood updates (LSU), and acknowledge receipt (LSAck) until every router holds an identical LSDB.',
    keyTakeaways: [
      'OSPF packet types (Hello, DBD, LSR, LSU, LSAck) carry Link-State Advertisements (LSAs).',
      'Every Area 0 router converges on the same 4 Router-LSAs.',
    ],
    focusDeviceId: 'r-hr',
    inspectorTab: 'lsdb',
    actionLabel: 'Inspect Area 0 LSDB',
    actionKind: 'show-lsdb',
  },
  {
    id: 'spf',
    number: 6,
    title: 'Shortest Path First (SPF)',
    subtitle: 'Dijkstra algorithm over weighted links',
    summary:
      'Each router runs Dijkstra’s algorithm with itself as root over the LSDB graph. R-HR reaches R-FIN via R-IT (cost 10 + 10 = 20) rather than the direct backup link (cost 25).',
    keyTakeaways: [
      'Tentative candidates are evaluated by cumulative OSPF cost.',
      'Shortest-path tree (SPT) guarantees loop-free forwarding.',
    ],
    focusDeviceId: 'r-hr',
    inspectorTab: 'spf',
    actionLabel: 'Step Through R-HR SPF',
    actionKind: 'run-spf',
  },
  {
    id: 'routing',
    number: 7,
    title: 'Routing Table Generation',
    subtitle: 'Installing Connected & OSPF routes',
    summary:
      'From the completed SPT, each router extracts the next-hop IP, outgoing interface, and total metric for every remote departmental subnet.',
    keyTakeaways: [
      'Local LANs appear as Connected; remote LANs appear as OSPF.',
      'R-HR routes 10.10.3.0/24 (Finance) via next-hop R-IT (172.16.12.2).',
    ],
    focusDeviceId: 'r-hr',
    inspectorTab: 'routing',
    actionLabel: 'Inspect R-HR Routing Table',
    actionKind: 'show-routing',
  },
  {
    id: 'transmission',
    number: 8,
    title: 'Interdepartmental Packets',
    subtitle: 'End-to-end forwarding HR-PC-1 → FIN-ERP',
    summary:
      'Transmit a simulated packet from HR-PC-1 (10.10.1.10) to FIN-ERP (10.10.3.20). Watch it traverse SW-HR → R-HR → R-IT → R-FIN → SW-FIN → FIN-ERP.',
    keyTakeaways: [
      'L2 switches forward frames within each departmental LAN.',
      'Routers perform L3 OSPF next-hop lookups at every hop.',
    ],
    focusDeviceId: 'r-hr',
    inspectorTab: 'routing',
    actionLabel: 'Transmit HR → Finance Packet',
    actionKind: 'send-hr-fin',
  },
  {
    id: 'failure',
    number: 9,
    title: 'Failure & Convergence',
    subtitle: 'Link cut, LSA update & automatic reroute',
    summary:
      'Disable the R-IT ↔ R-FIN link (cost 10). OSPF detects the topology change, updates the LSDB, recomputes SPF, and reroutes HR → Finance over the direct backup link (cost 25).',
    keyTakeaways: [
      'Restore the link at any time to observe OSPF reconvergence back to the optimal path.',
      'If a LAN uplink fails, OSPF accurately reports the destination unreachable.',
    ],
    focusDeviceId: 'r-hr',
    focusLinkId: 'l-it-fin',
    inspectorTab: 'routing',
    actionLabel: 'Simulate R-IT ↔ R-FIN Failure',
    actionKind: 'fail-it-fin',
  },
];
