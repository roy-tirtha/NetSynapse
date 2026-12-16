# NetSynapse — Independent QA Acceptance Report

- **Project**: NetSynapse — *Design and Simulation of an Enterprise Network Using OSPF*
- **Audit Scope**: Full-system frontend UI/UX, canvas interaction, Guided Learning (Chapters 1–9), Network Designer, Live Simulation, Technical Inspector, Persistence, Architecture, Performance, Accessibility, and Security
- **Verification Methods**:
  - **Browser**: Live rendered testing at `http://localhost:5174/` across `1920×1080`, `1440×900`, `1280×800`, and `1024×700` in both Dark Blueprint and Light Paper themes
  - **Automated**: `vitest run` (`12/12` passing across `ospfEngine.test.ts` and `persistenceAndOps.test.ts`) + `tsc -b && vite build`
  - **Source**: Direct inspection of `src/App.tsx`, `src/components/*`, `src/engine/*`, `src/data/learningChapters.ts`, `src/index.css`

---

## 1. Control & Feature Acceptance Matrix

| Feature / Control | Intended Purpose | Verification Method | Status | Notes |
| --- | --- | --- | --- | --- |
| Mode Tabs (`Guided Learning`, `Network Designer`, `Live Simulation`) | Switch workspace modes | Browser | Pass | Clean transitions, preserves topology |
| Theme Toggle (`Dark Blueprint` / `Light Paper`) | Toggle theme + persist in LocalStorage | Browser + Source | Corrected | Updated canvas pill copy for Light Paper |
| Save / Load / Reset / Blank Topology | Persist and reset topologies with unsaved-change guard | Browser + Automated | Pass | Tested Cancel/Confirm, refresh reload, QuotaExceededError |
| Validation Status Pill | Report blocking config errors or `OSPF Area 0 Ready` | Browser + Automated | Corrected | Fixed singular/plural `"1 Config Error"` |
| Guided Learning Chapters 1–9 | Teach OSPF progression interactively | Browser | Corrected | Nominal chapters (3–7) now restore nominal state after Ch 9 failure |
| Network Designer Palette & Connect Tool | Add Router/Switch/PC/Server, connect, self/dup guards, Esc cancel | Browser + Automated | Corrected | Fixed device click selection in Designer & non-colliding default IPs |
| Department Metadata Manager | Create departments with color & subnet | Browser | Corrected | Auto-increments next suggested subnet |
| Canvas Zoom / Pan / Fit | Zoom in/out, drag pan, fit topology bounds | Browser | Corrected | `Fit` now computes device bounding box |
| Diagonal Backbone Cost Badges (`C:25`, `C:15`) | Display and allow clicking link costs | Browser | Corrected | Offset colliding midpoint labels so both are visible & clickable |
| Right Inspector (`Overview/Edit`, `Neighbors`, `LSDB`, `SPF`, `Routes`) | Inspect & edit devices, links, OSPF state | Browser | Corrected | Auto-switches to `Overview` & disables OSPF tabs for non-routers/links; clamps link cost `[1, 65535]` |
| Bottom Timeline & Playback (`Play/Pause`, `Step`, `Prev`, `Reset`, `Speed`, Filters) | Step/play/rewind synchronized OSPF & data frames | Browser | Pass | Verified `0.5×`/`1×`/`2×`, row click, failed-link frame sync |
| Live Simulation (`Transmit`, `Fail/Restore Link`) | OSPF convergence, same-LAN L2, L3 LPM forwarding, failover | Browser + Automated | Corrected | Fixed `Last Packet Hop Trace` omitting egress router hop (`R-FIN` / `R2`) |
| Custom Network End-to-End (2R, 2SW, 3 Endpoints, 2 Depts) | Build, validate, converge, fail/restore, save, reload | Browser | Pass | All 11 sub-scenarios verified in UI |

---

## 2. Confirmed & Resolved Defects

1. **[High] Device click in Network Designer cleared selection** (`src/components/TopologyCanvas.tsx`): `<svg onClick>` fired `onCanvasClickEmpty` after pointer capture on device drag/click. Fixed via `suppressNextSvgClickRef` and selecting on `onPointerDown`.
2. **[High] Non-router/link selections left OSPF tabs enabled with stale router data** (`src/App.tsx`, `src/components/RightInspector.tsx`): Selecting a Switch, PC, or Link now switches to `Overview` and disables OSPF-only tabs.
3. **[Medium] `Last Packet Hop Trace` omitted egress router hop** (`src/engine/forwarding.ts`): Added the `RouteLookup` hop for `dstGw.router` before L2 delivery onto the destination LAN. Verified by unit test + browser.
4. **[Medium] Overlapping diagonal cost badges (`C:25` covered `C:15`)** (`src/components/TopologyCanvas.tsx`): Added collision detection for link midpoint labels and offset colliding badges along the link vector.
5. **[Medium] `Fit to screen` did not fit custom topology bounds** (`src/components/TopologyCanvas.tsx`): Implemented bounding-box fit calculation centered in `1000×600`.
6. **[Medium] Ch 7 after Ch 9 retained failed link state** (`src/App.tsx`): Nominal chapters (3–7) now restore nominal state if a link failure is active.
7. **[Medium] Left sidebar CTA clipped below fold at `1280×800` and `1024×700`** (`src/index.css`, `src/components/LeftSidebar.tsx`): Added scrollable `.chapter-list` at `max-height: 840px` and responsive sidebar/header sizing at `max-width: 1180px`.
8. **[Low] Default IP collision on new devices & minor UI polish** (`src/engine/topologyOps.ts`, `src/components/TopologyCanvas.tsx`, `src/components/RightInspector.tsx`, `src/App.tsx`): Non-colliding default IPs/RIDs, theme-aware canvas badge, singular error pill, clamped link cost.
