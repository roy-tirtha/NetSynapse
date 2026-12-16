import { NetworkTopology } from './types';

export function createEnterpriseTopology(): NetworkTopology {
  return {
    id: 'enterprise-ospf-area0',
    name: 'Enterprise 4-Department OSPF Area 0',
    departments: [
      { id: 'hr', name: 'Human Resources', subnet: '10.10.1.0/24', color: '#2563eb' },
      { id: 'it', name: 'Information Technology', subnet: '10.10.2.0/24', color: '#0d9488' },
      { id: 'finance', name: 'Finance', subnet: '10.10.3.0/24', color: '#d97706' },
      { id: 'sales', name: 'Sales', subnet: '10.10.4.0/24', color: '#7c3aed' },
    ],
    devices: [
      // Backbone / Department Gateway Routers (arranged in a clean diamond/square)
      {
        id: 'r-hr',
        name: 'R-HR',
        type: 'router',
        departmentId: 'hr',
        x: 340,
        y: 190,
        routerId: '1.1.1.1',
        ospfEnabled: true,
        areaId: '0.0.0.0',
        interfaces: [
          { id: 'r-hr-lan', name: 'Gig0/0', ip: '10.10.1.1', subnetMask: '255.255.255.0', prefixLen: 24, ospfEnabled: true, cost: 1, linkId: 'l-hr-sw' },
          { id: 'r-hr-it', name: 'Gig0/1', ip: '172.16.12.1', subnetMask: '255.255.255.252', prefixLen: 30, ospfEnabled: true, cost: 10, linkId: 'l-hr-it' },
          { id: 'r-hr-sales', name: 'Gig0/2', ip: '172.16.41.2', subnetMask: '255.255.255.252', prefixLen: 30, ospfEnabled: true, cost: 20, linkId: 'l-sales-hr' },
          { id: 'r-hr-fin', name: 'Gig0/3', ip: '172.16.13.1', subnetMask: '255.255.255.252', prefixLen: 30, ospfEnabled: true, cost: 25, linkId: 'l-hr-fin' },
        ],
      },
      {
        id: 'r-it',
        name: 'R-IT',
        type: 'router',
        departmentId: 'it',
        x: 660,
        y: 190,
        routerId: '2.2.2.2',
        ospfEnabled: true,
        areaId: '0.0.0.0',
        interfaces: [
          { id: 'r-it-lan', name: 'Gig0/0', ip: '10.10.2.1', subnetMask: '255.255.255.0', prefixLen: 24, ospfEnabled: true, cost: 1, linkId: 'l-it-sw' },
          { id: 'r-it-hr', name: 'Gig0/1', ip: '172.16.12.2', subnetMask: '255.255.255.252', prefixLen: 30, ospfEnabled: true, cost: 10, linkId: 'l-hr-it' },
          { id: 'r-it-fin', name: 'Gig0/2', ip: '172.16.23.1', subnetMask: '255.255.255.252', prefixLen: 30, ospfEnabled: true, cost: 10, linkId: 'l-it-fin' },
          { id: 'r-it-sales', name: 'Gig0/3', ip: '172.16.24.1', subnetMask: '255.255.255.252', prefixLen: 30, ospfEnabled: true, cost: 15, linkId: 'l-it-sales' },
        ],
      },
      {
        id: 'r-fin',
        name: 'R-FIN',
        type: 'router',
        departmentId: 'finance',
        x: 660,
        y: 410,
        routerId: '3.3.3.3',
        ospfEnabled: true,
        areaId: '0.0.0.0',
        interfaces: [
          { id: 'r-fin-lan', name: 'Gig0/0', ip: '10.10.3.1', subnetMask: '255.255.255.0', prefixLen: 24, ospfEnabled: true, cost: 1, linkId: 'l-fin-sw' },
          { id: 'r-fin-it', name: 'Gig0/1', ip: '172.16.23.2', subnetMask: '255.255.255.252', prefixLen: 30, ospfEnabled: true, cost: 10, linkId: 'l-it-fin' },
          { id: 'r-fin-sales', name: 'Gig0/2', ip: '172.16.34.1', subnetMask: '255.255.255.252', prefixLen: 30, ospfEnabled: true, cost: 10, linkId: 'l-fin-sales' },
          { id: 'r-fin-hr', name: 'Gig0/3', ip: '172.16.13.2', subnetMask: '255.255.255.252', prefixLen: 30, ospfEnabled: true, cost: 25, linkId: 'l-hr-fin' },
        ],
      },
      {
        id: 'r-sales',
        name: 'R-SALES',
        type: 'router',
        departmentId: 'sales',
        x: 340,
        y: 410,
        routerId: '4.4.4.4',
        ospfEnabled: true,
        areaId: '0.0.0.0',
        interfaces: [
          { id: 'r-sales-lan', name: 'Gig0/0', ip: '10.10.4.1', subnetMask: '255.255.255.0', prefixLen: 24, ospfEnabled: true, cost: 1, linkId: 'l-sales-sw' },
          { id: 'r-sales-fin', name: 'Gig0/1', ip: '172.16.34.2', subnetMask: '255.255.255.252', prefixLen: 30, ospfEnabled: true, cost: 10, linkId: 'l-fin-sales' },
          { id: 'r-sales-hr', name: 'Gig0/2', ip: '172.16.41.1', subnetMask: '255.255.255.252', prefixLen: 30, ospfEnabled: true, cost: 20, linkId: 'l-sales-hr' },
          { id: 'r-sales-it', name: 'Gig0/3', ip: '172.16.24.2', subnetMask: '255.255.255.252', prefixLen: 30, ospfEnabled: true, cost: 15, linkId: 'l-it-sales' },
        ],
      },

      // HR Department LAN
      {
        id: 'sw-hr',
        name: 'SW-HR',
        type: 'switch',
        departmentId: 'hr',
        x: 190,
        y: 130,
        interfaces: [
          { id: 'sw-hr-up', name: 'Fa0/1', ip: '', subnetMask: '', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-hr-sw' },
          { id: 'sw-hr-p1', name: 'Fa0/2', ip: '', subnetMask: '', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw-hr-pc' },
          { id: 'sw-hr-p2', name: 'Fa0/3', ip: '', subnetMask: '', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw-hr-srv' },
        ],
      },
      {
        id: 'pc-hr',
        name: 'HR-PC-1',
        type: 'pc',
        departmentId: 'hr',
        x: 80,
        y: 80,
        defaultGateway: '10.10.1.1',
        interfaces: [
          { id: 'pc-hr-eth0', name: 'Eth0', ip: '10.10.1.10', subnetMask: '255.255.255.0', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw-hr-pc' },
        ],
      },
      {
        id: 'srv-hr',
        name: 'HR-Portal',
        type: 'server',
        departmentId: 'hr',
        x: 80,
        y: 185,
        defaultGateway: '10.10.1.1',
        interfaces: [
          { id: 'srv-hr-eth0', name: 'Eth0', ip: '10.10.1.20', subnetMask: '255.255.255.0', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw-hr-srv' },
        ],
      },

      // IT Department LAN
      {
        id: 'sw-it',
        name: 'SW-IT',
        type: 'switch',
        departmentId: 'it',
        x: 810,
        y: 130,
        interfaces: [
          { id: 'sw-it-up', name: 'Fa0/1', ip: '', subnetMask: '', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-it-sw' },
          { id: 'sw-it-p1', name: 'Fa0/2', ip: '', subnetMask: '', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw-it-pc' },
          { id: 'sw-it-p2', name: 'Fa0/3', ip: '', subnetMask: '', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw-it-srv' },
        ],
      },
      {
        id: 'pc-it',
        name: 'IT-Admin-PC',
        type: 'pc',
        departmentId: 'it',
        x: 920,
        y: 80,
        defaultGateway: '10.10.2.1',
        interfaces: [
          { id: 'pc-it-eth0', name: 'Eth0', ip: '10.10.2.10', subnetMask: '255.255.255.0', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw-it-pc' },
        ],
      },
      {
        id: 'srv-it',
        name: 'IT-Monitor',
        type: 'server',
        departmentId: 'it',
        x: 920,
        y: 185,
        defaultGateway: '10.10.2.1',
        interfaces: [
          { id: 'srv-it-eth0', name: 'Eth0', ip: '10.10.2.20', subnetMask: '255.255.255.0', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw-it-srv' },
        ],
      },

      // Finance Department LAN
      {
        id: 'sw-fin',
        name: 'SW-FIN',
        type: 'switch',
        departmentId: 'finance',
        x: 810,
        y: 470,
        interfaces: [
          { id: 'sw-fin-up', name: 'Fa0/1', ip: '', subnetMask: '', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-fin-sw' },
          { id: 'sw-fin-p1', name: 'Fa0/2', ip: '', subnetMask: '', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw-fin-pc' },
          { id: 'sw-fin-p2', name: 'Fa0/3', ip: '', subnetMask: '', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw-fin-srv' },
        ],
      },
      {
        id: 'pc-fin',
        name: 'FIN-PC-1',
        type: 'pc',
        departmentId: 'finance',
        x: 920,
        y: 420,
        defaultGateway: '10.10.3.1',
        interfaces: [
          { id: 'pc-fin-eth0', name: 'Eth0', ip: '10.10.3.10', subnetMask: '255.255.255.0', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw-fin-pc' },
        ],
      },
      {
        id: 'srv-fin',
        name: 'FIN-ERP',
        type: 'server',
        departmentId: 'finance',
        x: 920,
        y: 525,
        defaultGateway: '10.10.3.1',
        interfaces: [
          { id: 'srv-fin-eth0', name: 'Eth0', ip: '10.10.3.20', subnetMask: '255.255.255.0', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw-fin-srv' },
        ],
      },

      // Sales Department LAN
      {
        id: 'sw-sales',
        name: 'SW-SALES',
        type: 'switch',
        departmentId: 'sales',
        x: 190,
        y: 470,
        interfaces: [
          { id: 'sw-sales-up', name: 'Fa0/1', ip: '', subnetMask: '', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sales-sw' },
          { id: 'sw-sales-p1', name: 'Fa0/2', ip: '', subnetMask: '', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw-sales-pc' },
          { id: 'sw-sales-p2', name: 'Fa0/3', ip: '', subnetMask: '', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw-sales-srv' },
        ],
      },
      {
        id: 'pc-sales',
        name: 'SALES-PC-1',
        type: 'pc',
        departmentId: 'sales',
        x: 80,
        y: 420,
        defaultGateway: '10.10.4.1',
        interfaces: [
          { id: 'pc-sales-eth0', name: 'Eth0', ip: '10.10.4.10', subnetMask: '255.255.255.0', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw-sales-pc' },
        ],
      },
      {
        id: 'srv-sales',
        name: 'SALES-CRM',
        type: 'server',
        departmentId: 'sales',
        x: 80,
        y: 525,
        defaultGateway: '10.10.4.1',
        interfaces: [
          { id: 'srv-sales-eth0', name: 'Eth0', ip: '10.10.4.20', subnetMask: '255.255.255.0', prefixLen: 24, ospfEnabled: false, cost: 1, linkId: 'l-sw-sales-srv' },
        ],
      },
    ],
    links: [
      // OSPF Area 0 Redundant Backbone
      { id: 'l-hr-it', sourceDeviceId: 'r-hr', sourceInterfaceId: 'r-hr-it', targetDeviceId: 'r-it', targetInterfaceId: 'r-it-hr', cost: 10, bandwidthMbps: 1000, enabled: true, label: 'Cost 10' },
      { id: 'l-it-fin', sourceDeviceId: 'r-it', sourceInterfaceId: 'r-it-fin', targetDeviceId: 'r-fin', targetInterfaceId: 'r-fin-it', cost: 10, bandwidthMbps: 1000, enabled: true, label: 'Cost 10' },
      { id: 'l-fin-sales', sourceDeviceId: 'r-fin', sourceInterfaceId: 'r-fin-sales', targetDeviceId: 'r-sales', targetInterfaceId: 'r-sales-fin', cost: 10, bandwidthMbps: 1000, enabled: true, label: 'Cost 10' },
      { id: 'l-sales-hr', sourceDeviceId: 'r-sales', sourceInterfaceId: 'r-sales-hr', targetDeviceId: 'r-hr', targetInterfaceId: 'r-hr-sales', cost: 20, bandwidthMbps: 500, enabled: true, label: 'Cost 20' },
      { id: 'l-it-sales', sourceDeviceId: 'r-it', sourceInterfaceId: 'r-it-sales', targetDeviceId: 'r-sales', targetInterfaceId: 'r-sales-it', cost: 15, bandwidthMbps: 1000, enabled: true, label: 'Cost 15' },
      { id: 'l-hr-fin', sourceDeviceId: 'r-hr', sourceInterfaceId: 'r-hr-fin', targetDeviceId: 'r-fin', targetInterfaceId: 'r-fin-hr', cost: 25, bandwidthMbps: 500, enabled: true, label: 'Cost 25' },

      // HR LAN
      { id: 'l-hr-sw', sourceDeviceId: 'r-hr', sourceInterfaceId: 'r-hr-lan', targetDeviceId: 'sw-hr', targetInterfaceId: 'sw-hr-up', cost: 1, bandwidthMbps: 1000, enabled: true },
      { id: 'l-sw-hr-pc', sourceDeviceId: 'sw-hr', sourceInterfaceId: 'sw-hr-p1', targetDeviceId: 'pc-hr', targetInterfaceId: 'pc-hr-eth0', cost: 1, bandwidthMbps: 1000, enabled: true },
      { id: 'l-sw-hr-srv', sourceDeviceId: 'sw-hr', sourceInterfaceId: 'sw-hr-p2', targetDeviceId: 'srv-hr', targetInterfaceId: 'srv-hr-eth0', cost: 1, bandwidthMbps: 1000, enabled: true },

      // IT LAN
      { id: 'l-it-sw', sourceDeviceId: 'r-it', sourceInterfaceId: 'r-it-lan', targetDeviceId: 'sw-it', targetInterfaceId: 'sw-it-up', cost: 1, bandwidthMbps: 1000, enabled: true },
      { id: 'l-sw-it-pc', sourceDeviceId: 'sw-it', sourceInterfaceId: 'sw-it-p1', targetDeviceId: 'pc-it', targetInterfaceId: 'pc-it-eth0', cost: 1, bandwidthMbps: 1000, enabled: true },
      { id: 'l-sw-it-srv', sourceDeviceId: 'sw-it', sourceInterfaceId: 'sw-it-p2', targetDeviceId: 'srv-it', targetInterfaceId: 'srv-it-eth0', cost: 1, bandwidthMbps: 1000, enabled: true },

      // Finance LAN
      { id: 'l-fin-sw', sourceDeviceId: 'r-fin', sourceInterfaceId: 'r-fin-lan', targetDeviceId: 'sw-fin', targetInterfaceId: 'sw-fin-up', cost: 1, bandwidthMbps: 1000, enabled: true },
      { id: 'l-sw-fin-pc', sourceDeviceId: 'sw-fin', sourceInterfaceId: 'sw-fin-p1', targetDeviceId: 'pc-fin', targetInterfaceId: 'pc-fin-eth0', cost: 1, bandwidthMbps: 1000, enabled: true },
      { id: 'l-sw-fin-srv', sourceDeviceId: 'sw-fin', sourceInterfaceId: 'sw-fin-p2', targetDeviceId: 'srv-fin', targetInterfaceId: 'srv-fin-eth0', cost: 1, bandwidthMbps: 1000, enabled: true },

      // Sales LAN
      { id: 'l-sales-sw', sourceDeviceId: 'r-sales', sourceInterfaceId: 'r-sales-lan', targetDeviceId: 'sw-sales', targetInterfaceId: 'sw-sales-up', cost: 1, bandwidthMbps: 1000, enabled: true },
      { id: 'l-sw-sales-pc', sourceDeviceId: 'sw-sales', sourceInterfaceId: 'sw-sales-p1', targetDeviceId: 'pc-sales', targetInterfaceId: 'pc-sales-eth0', cost: 1, bandwidthMbps: 1000, enabled: true },
      { id: 'l-sw-sales-srv', sourceDeviceId: 'sw-sales', sourceInterfaceId: 'sw-sales-p2', targetDeviceId: 'srv-sales', targetInterfaceId: 'srv-sales-eth0', cost: 1, bandwidthMbps: 1000, enabled: true },
    ],
  };
}
