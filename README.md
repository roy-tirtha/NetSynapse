# NetSynapse — Design and Simulation of an Enterprise Network Using OSPF

NetSynapse is an interactive, browser-based enterprise networking education and OSPF Area 0 simulation workbench built with React, TypeScript, Vite, and SVG.

## Features

1. **Guided Learning (9 Interactive Chapters)**:
   - Enterprise mission, IP addressing & `/30` backbone links, OSPF Hello discovery, P2P adjacency formation, LSDB synchronization (`DBD`, `LSR`, `LSU`, `LSAck`), step-by-step Dijkstra SPF calculation, routing table generation, interdepartmental packet transmission, and link failure convergence.
2. **Network Designer**:
   - Add routers, switches, PCs, and servers; drag-and-drop repositioning; click-to-connect links; create departments; edit Router IDs, IPv4 interfaces, and OSPF link costs; live topology validation; LocalStorage save/load; reset to the 4-department enterprise template.
3. **Live Simulation**:
   - Real-time deterministic OSPF engine computing neighbor tables, Area 0 Router-LSAs, step-by-step Dijkstra SPF trees, and routing tables.
   - Animated packet forwarding (`HR-PC-1` → `FIN-ERP`, etc.) across L2 switches and L3 OSPF routers.
   - Backbone & LAN link failure/recovery injection with live route recalculation and unreachable detection.
4. **Dual Blueprint Themes**:
   - **Dark Blueprint** (default) and **Light Paper** mode, with collapsible sidebars and timeline for smaller laptop screens.

## Local Startup

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### Tests & Production Build

```bash
npm test       # Run Vitest OSPF engine suite
npm run build  # Type-check and build production bundle in dist/
```

## Educational Accuracy Boundary & Known Limitations

NetSynapse is an educational OSPF simulator, not a full RFC 2328 packet-level emulator:
- **Single-Area OSPF Area 0 (`0.0.0.0`)** only; multi-area ABR/ASBR summarization is not supported.
- **Point-to-Point Backbone Links**: Router-to-router links use simplified P2P adjacency (no DR/BDR election on broadcast segments).
- **Deterministic Convergence**: Link-state flooding and SPF recalculation are modeled deterministically on topology/state changes rather than simulating real-time Hello/Dead timers.
- **L2 Switching**: Switches forward frames transparently within their attached departmental LAN without STP/VLAN tagging.
