<div align="center">

<img src="docs/assets/netsynapse-emblem.svg" alt="NetSynapse OSPF Area 0 Emblem" width="88" height="88" />

# NetSynapse

### **Design. Connect. Simulate. Understand.**

*Design and Simulation of an Enterprise Network Using OSPF*

An interactive, browser-based enterprise network simulation platform that makes **OSPF Area 0 routing**, **hop-by-hop packet forwarding**, and **link failure recovery** easy to understand through visual, step-by-step simulations.

<p>
  <img src="https://img.shields.io/badge/NetSynapse-v1.0-0ea5e9?style=flat-square" alt="NetSynapse v1.0" />
  <img src="https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react&logoColor=0f172a" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178c6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.7" />
  <img src="https://img.shields.io/badge/Vite-6.1-646cff?style=flat-square&logo=vite&logoColor=white" alt="Vite 6.1" />
  <img src="https://img.shields.io/badge/OSPF-Area%200%20(0.0.0.0)-22c55e?style=flat-square" alt="OSPF Area 0" />
  <img src="https://img.shields.io/badge/Vitest-12%2F12%20Passing-10b981?style=flat-square&logo=vitest&logoColor=white" alt="Vitest 12/12 Passing" />
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-475569?style=flat-square" alt="Windows | macOS | Linux" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-f59e0b?style=flat-square" alt="License: MIT" /></a>
</p>

<p>
  <a href="#-about-netsynapse">About</a> •
  <a href="#-application-showcase">Showcase</a> •
  <a href="#-enterprise-network-scenario">Enterprise Scenario</a> •
  <a href="#-understanding-ospf">OSPF Explained</a> •
  <a href="#-installation">Installation</a> •
  <a href="#-beginner-quick-start-guide">Quick Start</a> •
  <a href="#-system-architecture">Architecture</a> •
  <a href="#-testing-and-reliability">Testing</a>
</p>

<br />

<img src="docs/assets/screenshots/netsynapse-dark-overview.webp" alt="NetSynapse Dark Blueprint workspace showing the 4-department enterprise OSPF Area 0 topology, Guided Curriculum, Router Inspector, and Timeline" width="100%" />

<sub><i>NetSynapse v1.0 in Dark Blueprint mode — visualizing a 4-department enterprise network running OSPF Area 0.0.0.0 directly in the browser.</i></sub>

</div>

---

## 📑 Table of Contents

1. [🌐 About NetSynapse](#-about-netsynapse)
2. [🖥️ Application Showcase](#️-application-showcase)
3. [✨ Key Features](#-key-features)
4. [🏢 Enterprise Network Scenario](#-enterprise-network-scenario)
5. [🧭 Application Modes](#-application-modes)
6. [📡 Understanding OSPF](#-understanding-ospf)
7. [💻 Installation](#-installation)
8. [🚀 Beginner Quick-Start Guide](#-beginner-quick-start-guide)
9. [⚡ Network Simulation Walkthrough](#-network-simulation-walkthrough)
10. [🧩 System Architecture](#-system-architecture)
11. [🛠️ Technology Stack](#️-technology-stack)
12. [📂 Project Structure](#-project-structure)
13. [🧪 Testing and Reliability](#-testing-and-reliability)
14. [🔧 Troubleshooting](#-troubleshooting)
15. [❓ Frequently Asked Questions](#-frequently-asked-questions)
16. [🎓 Educational Scope and Limitations](#-educational-scope-and-limitations)
17. [📚 Additional Documentation](#-additional-documentation)
18. [👨‍💻 Author & Acknowledgments](#-author--acknowledgments)
19. [📜 License](#-license)

---

## 🌐 About NetSynapse

Large organizations rarely put every computer on a single network. Instead, departments like **Human Resources**, **IT**, **Finance**, and **Sales** each operate on their own local network (subnet). To let employees in one department reach servers in another, **routers** must learn which paths exist across the company and which path is the fastest.

**OSPF (Open Shortest Path First)** is one of the most widely used enterprise routing protocols. Rather than relying on brittle, manually typed static routes, OSPF lets routers automatically discover their neighbors, share a map of the network, calculate shortest paths using **Dijkstra's algorithm**, and reroute traffic automatically when a cable or link fails.

**NetSynapse** turns these invisible protocol mechanics into an interactive, visual workbench in your web browser:

- **No Cisco Packet Tracer required**: Runs natively in any modern web browser with zero external emulators, virtual machines, or licenses.
- **Learn by seeing**: Watch OSPF neighbor states progress, inspect each router's Link-State Database (LSDB), step through Dijkstra's Shortest Path First (SPF) tree, and trace packets hop by hop.
- **Design and break things safely**: Build custom topologies, inject link failures, and observe real-time route recalculation.

> **Educational Simulator vs. Production Emulator:** NetSynapse is an interactive **educational simulator** designed for learning and academic demonstration. It does **not** connect to or configure physical enterprise routers, nor does it emulate full packet-level RFC 2328 wire framing.

---

## 🖥️ Application Showcase

### Dual Blueprint Themes

NetSynapse includes **Dark Blueprint** (default) for extended lab sessions and **Light Paper** for classrooms, projectors, and printed academic reports.

<img src="docs/assets/screenshots/netsynapse-light-overview.webp" alt="NetSynapse Light Paper theme showing the 4-department enterprise topology" width="100%" />

<sub><i>Light Paper theme (`OSPF AREA 0.0.0.0 · LIGHT PAPER VIEW`) with full topology, chapter curriculum, and device inspector.</i></sub>

### Guided Learning & Technical Inspectors

Every OSPF stage is paired with a live canvas animation and a synchronized technical inspector on the right-hand panel.

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/screenshots/ospf-neighbor-discovery.webp" alt="OSPF Neighbor Discovery showing Hello packets on canvas and 2-Way / Down states in the Neighbors tab" width="100%" />
      <br />
      <sub><b>OSPF Neighbor Discovery</b> — Hello packets establish bidirectional <code>2-Way</code> visibility between peers.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/screenshots/lsdb-inspector.webp" alt="LSDB Inspector showing 4 synchronized Area 0 Router-LSAs" width="100%" />
      <br />
      <sub><b>LSDB Inspector</b> — All Area 0 routers converge on identical Router-LSAs (<code>1.1.1.1</code> – <code>4.4.4.4</code>).</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/screenshots/shortest-path-calculation.webp" alt="Dijkstra SPF Tree visualization highlighting shortest paths from root R-HR" width="100%" />
      <br />
      <sub><b>Dijkstra SPF Tree</b> — Step-by-step candidate evaluation and shortest-path tree highlight.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/screenshots/routing-table.webp" alt="Routing Table Inspector showing Connected and OSPF routes on R-HR" width="100%" />
      <br />
      <sub><b>Routing Table Inspector</b> — Connected LANs and OSPF-learned remote subnets with next-hop IPs.</sub>
    </td>
  </tr>
</table>

### Custom Network Design & Live Packet Failover

<img src="docs/assets/screenshots/network-designer.webp" alt="Network Designer mode showing device palette, link tool, department manager, and live validation" width="100%" />

<sub><i><b>Network Designer</b> — Add routers, switches, PCs, and servers, wire links, manage department subnets, and validate OSPF readiness in real time.</i></sub>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/screenshots/packet-transmission.webp" alt="Live Simulation showing an ICMP packet in transit from HR-PC-1 to FIN-ERP via R-IT" width="100%" />
      <br />
      <sub><b>Active Packet Transmission</b> — Animated packet traversing <code>HR-PC-1 → SW-HR → R-HR → R-IT → R-FIN → SW-FIN → FIN-ERP</code>.</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/screenshots/network-failover.webp" alt="Network failover showing R-IT to R-FIN link DOWN and automatic reroute via direct R-HR to R-FIN backup link" width="100%" />
      <br />
      <sub><b>Link Failure &amp; Reroute</b> — With <code>R-IT ↔ R-FIN</code> down, OSPF reroutes via the direct <code>R-HR ↔ R-FIN</code> backup link (metric 29).</sub>
    </td>
  </tr>
</table>

---

## ✨ Key Features

| Category | Verified Capabilities | What You Can Do |
| --- | --- | --- |
| **Visualization** | Interactive SVG Canvas, Zoom / Pan / Fit, Dark & Light Themes | Inspect the full enterprise topology, zoom into subnets, fit bounds to screen, and switch between **Dark Blueprint** and **Light Paper** modes. |
| **Education** | 9-Chapter Guided Curriculum | Walk through OSPF from enterprise IP planning to link-failure reconvergence with one-click chapter actions. |
| **Network Design** | Device Palette, Link Tool, Department Tags, Validation | Drag-and-drop routers, switches, PCs, and servers; create custom departments; edit Router IDs, IPv4 addresses, and OSPF costs with instant error checking. |
| **OSPF Engine** | Progressive Neighbor States, Per-Router LSDB, Dijkstra SPF, Routing Tables | Observe `Down → Init → 2-Way → ExStart → Exchange → Loading → Full`, inspect Router-LSAs, step through SPF, and read installed routes. |
| **Packet & Failure Lab** | Hop-by-Hop Packet Forwarding, Link Failure & Restoration | Send simulated packets between any two endpoints, inspect exact L2/L3 hop traces, disable/restore backbone or LAN links, and watch automatic rerouting. |
| **Playback & Storage** | Synchronized Timeline, LocalStorage Persistence, Unsaved-Change Guard | Play, pause, step forward/backward, adjust speed (`0.5×`, `1×`, `2×`), filter `ALL`/`OSPF`/`DATA` events, and save topologies locally in your browser. |

---

## 🏢 Enterprise Network Scenario

NetSynapse ships with a pre-built **4-Department Enterprise Network** operating in **OSPF Area 0 (`0.0.0.0`)**.

### Why Departments Use Separate Subnets & Gateways

- **Separate `/24` LAN Subnets**: Each department has its own IP address range (for example, `10.10.1.0/24` for Human Resources) to isolate local traffic and keep addressing organized.
- **Default Gateway**: End devices (`PCs` and `Servers`) only know how to talk directly to devices in their own subnet. When `HR-PC-1` (`10.10.1.10`) wants to reach `FIN-ERP` (`10.10.3.20`), it sends the packet to its **default gateway** (`R-HR` at `10.10.1.1`).
- **OSPF Backbone (`Area 0.0.0.0`)**: The four department routers (`R-HR`, `R-IT`, `R-FIN`, `R-SALES`) are interconnected using `/30` point-to-point transit subnets (`172.16.x.x/30`).
- **Link Costs & Redundancy**: High-speed 1 Gbps primary links have a lower OSPF cost (`10` or `15`), while lower-bandwidth 500 Mbps backup links have higher costs (`20` or `25`). If a primary link fails, OSPF automatically selects the next best path.

### Enterprise Topology Diagram

```mermaid
flowchart LR
  subgraph HR["Human Resources · 10.10.1.0/24"]
    HRPC["HR-PC-1<br/>10.10.1.10"] --- SWHR["SW-HR"]
    HRSRV["HR-Portal<br/>10.10.1.20"] --- SWHR
    SWHR ---|"Cost 1"| RHR(("R-HR<br/>RID 1.1.1.1"))
  end

  subgraph IT["Information Technology · 10.10.2.0/24"]
    RIT(("R-IT<br/>RID 2.2.2.2")) ---|"Cost 1"| SWIT["SW-IT"]
    SWIT --- ITPC["IT-Admin-PC<br/>10.10.2.10"]
    SWIT --- ITSRV["IT-Monitor<br/>10.10.2.20"]
  end

  subgraph FIN["Finance · 10.10.3.0/24"]
    RFIN(("R-FIN<br/>RID 3.3.3.3")) ---|"Cost 1"| SWFIN["SW-FIN"]
    SWFIN --- FINPC["FIN-PC-1<br/>10.10.3.10"]
    SWFIN --- FINSRV["FIN-ERP<br/>10.10.3.20"]
  end

  subgraph SALES["Sales · 10.10.4.0/24"]
    SPC["SALES-PC-1<br/>10.10.4.10"] --- SWSALES["SW-SALES"]
    SSRV["SALES-CRM<br/>10.10.4.20"] --- SWSALES
    SWSALES ---|"Cost 1"| RSALES(("R-SALES<br/>RID 4.4.4.4"))
  end

  RHR <-->|"Cost 10 · 172.16.12.0/30"| RIT
  RIT <-->|"Cost 10 · 172.16.23.0/30"| RFIN
  RFIN <-->|"Cost 10 · 172.16.34.0/30"| RSALES
  RSALES <-->|"Cost 20 · 172.16.41.0/30"| RHR
  RIT <-->|"Cost 15 · 172.16.24.0/30"| RSALES
  RHR <-->|"Cost 25 · 172.16.13.0/30"| RFIN
```

### Device Roles & Addressing Reference

| Device Type | Role in Simple English | Enterprise Examples | Addressing |
| --- | --- | --- | --- |
| **Router (L3)** | Connects different subnets, runs OSPF, and chooses the best path for packets. | `R-HR` (`1.1.1.1`), `R-IT` (`2.2.2.2`), `R-FIN` (`3.3.3.3`), `R-SALES` (`4.4.4.4`) | `/24` LAN gateway + `/30` backbone links |
| **Switch (L2)** | Connects computers and servers inside the same department to their gateway router. | `SW-HR`, `SW-IT`, `SW-FIN`, `SW-SALES` | Transparent L2 forwarding (no IP) |
| **PC Host** | Employee workstation that sends and receives departmental or cross-department traffic. | `HR-PC-1` (`10.10.1.10`), `IT-Admin-PC` (`10.10.2.10`), `FIN-PC-1` (`10.10.3.10`), `SALES-PC-1` (`10.10.4.10`) | `/24` IP + Default Gateway |
| **Server** | Shared enterprise application host accessed by users across departments. | `HR-Portal` (`10.10.1.20`), `IT-Monitor` (`10.10.2.20`), `FIN-ERP` (`10.10.3.20`), `SALES-CRM` (`10.10.4.20`) | `/24` IP + Default Gateway |

---

## 🧭 Application Modes

NetSynapse is organized into three complementary modes in the top navigation bar:

### 1. 🎓 Guided Learning (`GUIDED LEARNING`)

Designed for beginners and classroom walkthroughs, Guided Learning presents **9 interactive chapters** that configure the simulator and highlight the relevant inspector automatically:

| # | Chapter Title | What You Learn |
| --- | --- | --- |
| **1** | **Enterprise Mission** | Why enterprises segment 4 departments and use a redundant OSPF mesh instead of brittle static routes. |
| **2** | **Architecture & IP Addressing** | How `/24` LAN subnets, `/30` point-to-point backbone links (`172.16.x.x/30`), and Router IDs work together. |
| **3** | **OSPF Neighbor Discovery** | How routers send **Hello** packets on Area `0.0.0.0` to discover directly attached peers (`Init → 2-Way`). |
| **4** | **Adjacency Formation** | How point-to-point neighbors progress through `ExStart` and `Exchange` to `Full` adjacency without DR/BDR overhead. |
| **5** | **LSDB Synchronization** | How routers exchange `DBD`, `LSR`, `LSU`, and `LSAck` packets until every router holds the same 4 Router-LSAs. |
| **6** | **Shortest Path First (SPF)** | How Dijkstra's algorithm evaluates cumulative link costs (e.g., `R-HR → R-IT → R-FIN` = cost `20` vs. direct `25`). |
| **7** | **Routing Table Generation** | How each router installs local `Connected` routes and remote `OSPF` routes with next-hop IPs and metrics. |
| **8** | **Interdepartmental Packets** | How a packet travels end-to-end from `HR-PC-1` (`10.10.1.10`) to `FIN-ERP` (`10.10.3.20`) across L2 switches and L3 routers. |
| **9** | **Failure & Convergence** | What happens when `R-IT ↔ R-FIN` fails: LSA flooding, SPF recalculation, automatic rerouting, and link restoration. |

### 2. 🛠️ Network Designer (`NETWORK DESIGNER`)

Build your own topologies from scratch or customize the enterprise network:

- **Add Devices**: Click `Router`, `Switch`, `PC Host`, or `Server` in the `TOPOLOGY PALETTE`, then drag nodes anywhere on the canvas.
- **Connect Devices**: Activate `Connect Two Devices`, click a source node, and click a target node (includes self-loop and duplicate-link guards; press `Esc` to cancel).
- **Manage Departments**: Create custom departments with color tags and auto-incremented `/24` subnets.
- **Configure & Validate**: Edit Router IDs, IPv4 addresses, prefix lengths, default gateways, and OSPF link costs (`1`–`65535`). A live `VALIDATION` panel catches IP conflicts, subnet mismatches, or missing gateways before simulation.
- **Save & Load**: Persist topologies in browser `LocalStorage` with unsaved-changes protection, or reset to the default 4-department template.

### 3. ⚡ Live Simulation (`LIVE SIMULATION`)

Test routing behavior in real time using the `SIMULATION LAB`:

- **Packet Transmission**: Pick any `Source Device` and `Destination Device` and click `Transmit Simulated Packet` to watch animated forwarding and inspect the `LAST PACKET HOP TRACE`.
- **Backbone Link Failure Lab**: Toggle any backbone link `UP` or `DOWN` to watch OSPF recompute paths, or disable a LAN uplink to verify `Unreachable` detection.
- **Synchronized Timeline**: Use `PLAY`, `STEP`, `Prev`, `RESET`, speed controls (`0.5×`, `1×`, `2×`), and `ALL` / `OSPF` / `DATA` filters to examine every protocol event.

---

## 📡 Understanding OSPF

**OSPF (Open Shortest Path First)** is a **link-state routing protocol**. Unlike older distance-vector protocols that only hear rumors from neighbors, every OSPF router builds a complete map of the network area and independently calculates the shortest loop-free path to every destination.

### How OSPF Converges in NetSynapse

```mermaid
flowchart LR
  A["1. Neighbor Discovery<br/>(Hello)"] --> B["2. Adjacency Formation<br/>(ExStart / Exchange)"]
  B --> C["3. LSDB Sync<br/>(DBD / LSR / LSU / LSAck)"]
  C --> D["4. SPF Calculation<br/>(Dijkstra)"]
  D --> E["5. Routing Table<br/>(Connected & OSPF)"]
  E --> F["6. Packet Forwarding<br/>(Longest Prefix Match)"]
```

### Supported Neighbor-State Progression

Within NetSynapse's educational point-to-point Area 0 model, router adjacencies progress through:

`Down` → `Init` → `2-Way` → `ExStart` → `Exchange` → `Loading` → `Full`

*(Note: Real-world OSPF networks on broadcast segments such as Ethernet also perform DR/BDR elections; NetSynapse models simplified point-to-point backbone links to keep the core link-state workflow clear for learners.)*

### The 5 OSPF Packet Types

| Packet Type | Plain-English Purpose |
| --- | --- |
| **Hello** | Discovers directly connected OSPF neighbors and verifies Area ID (`0.0.0.0`). |
| **DBD** *(Database Description)* | Summarizes a router's LSDB headers so peers can spot missing or newer LSAs. |
| **LSR** *(Link-State Request)* | Asks a neighbor for the full details of specific missing Router-LSAs. |
| **LSU** *(Link-State Update)* | Floods full Link-State Advertisements (LSAs) describing router links and costs. |
| **LSAck** *(Link-State Acknowledgment)* | Confirms reliable receipt of an LSU packet. |

---

## 💻 Installation

### Prerequisites

NetSynapse runs entirely in your browser using a local Vite development server. You do **not** need Cisco Packet Tracer, Docker, Python, Java, external API keys, or a backend database.

| Requirement | Minimum / Recommended | Where to Get It |
| --- | --- | --- |
| **Node.js** | **Node.js 20 LTS** or **22 LTS** recommended (Vite 6 supports `18+` / `20.19+` / `22.12+`) | [nodejs.org](https://nodejs.org/) |
| **npm** | Included automatically with Node.js | Bundled with Node.js |
| **Git** | Any modern version (optional if downloading ZIP) | [git-scm.com](https://git-scm.com/) |
| **Web Browser** | Modern Chromium, Firefox, or Safari | — |

Verify your tools are installed by running:

```bash
node --version
npm --version
git --version
```

> **Note:** A committed `package-lock.json` is included in the repository. You can use `npm install` (standard) or `npm ci` (reproducible clean install from the lockfile).

<details>
<summary><b>🪟 Windows 10 / 11 Installation Guide</b></summary>

1. Install **Node.js (LTS)** from [nodejs.org](https://nodejs.org/) and **Git for Windows** from [git-scm.com](https://git-scm.com/).
2. Open **Windows Terminal**, **Command Prompt (`cmd`)**, or **PowerShell**.
3. Navigate to the folder where you want to store the project (for example, `cd Documents`).
4. Clone the repository and start the app:

```powershell
git clone https://github.com/roy-tirtha/NetSynapse.git
cd NetSynapse
npm install
npm run dev
```

5. Open the local URL printed in your terminal (typically `http://localhost:5173/`).

**Common Windows Notes:**
- **PowerShell script execution policy error (`running scripts is disabled`)**: Instead of changing system-wide security policies, run the commands in **Command Prompt (`cmd`)** or invoke `npm.cmd install` and `npm.cmd run dev`.
- **`node` or `git` not recognized**: Close and reopen your terminal after installing Node.js/Git so updated `PATH` variables take effect.
- *Compatibility note: Windows instructions are derived from standard Node.js/Vite cross-platform tooling; primary verification was performed on macOS.*

</details>

<details>
<summary><b>🍎 macOS Installation Guide (Apple Silicon & Intel)</b></summary>

1. Install **Node.js (LTS)** from [nodejs.org](https://nodejs.org/) or optionally via [Homebrew](https://brew.sh/) (`brew install node`).
2. Git is available via Xcode Command Line Tools (`xcode-select --install`) or Homebrew (`brew install git`).
3. Open **Terminal**, clone the repository, install dependencies, and start the dev server:

```bash
git clone https://github.com/roy-tirtha/NetSynapse.git
cd NetSynapse
npm install
npm run dev
```

4. Open the URL printed in Terminal (typically `http://localhost:5173/`) in Safari, Chrome, or Firefox.

*Verified on macOS with Node.js `v26.13.1`, npm `11.20.0`, and Git `2.54.0`.*

</details>

<details>
<summary><b>🐧 Linux Installation Guide (Ubuntu / Debian, Fedora, Arch)</b></summary>

1. Install a current **Node.js LTS** version and **Git** (avoid outdated OS repository Node.js packages older than v18; see [nodejs.org/en/download](https://nodejs.org/en/download) or [nvm](https://github.com/nvm-sh/nvm)):
   - **Ubuntu / Debian**: Install Git via `sudo apt update && sudo apt install -y git`, and install Node.js 20/22 LTS via NodeSource or `nvm`.
   - **Fedora**: `sudo dnf install -y git nodejs npm` (verify `node --version` is 18+).
   - **Arch Linux**: `sudo pacman -S git nodejs npm`
2. Clone and run NetSynapse:

```bash
git clone https://github.com/roy-tirtha/NetSynapse.git
cd NetSynapse
npm install
npm run dev
```

3. Open the local URL shown in your terminal in your browser.
- *Compatibility note: Linux instructions follow standard Node.js/Vite tooling; native testing was performed on macOS.*

</details>

<details>
<summary><b>📦 Alternative Installation Without Git (ZIP Download)</b></summary>

If you do not have Git installed:

1. Open [https://github.com/roy-tirtha/NetSynapse](https://github.com/roy-tirtha/NetSynapse).
2. Click the green **`<> Code`** button and choose **Download ZIP**.
3. Extract the downloaded archive to a folder on your computer.
4. Open a terminal inside the extracted `NetSynapse-main` folder.
5. Run:

```bash
npm install
npm run dev
```

*(Downloading the ZIP still requires **Node.js** and **npm** to be installed.)*

</details>

### Running & Building Commands

| Command | Purpose | Notes |
| --- | --- | --- |
| `npm run dev` | Start local Vite development server | Prints the active URL (usually `http://localhost:5173/`, or the next free port if occupied). Keep the terminal open while using the app; press `Ctrl+C` to stop. |
| `npm run build` | Type-check (`tsc -b`) and build production bundle | Outputs optimized static files to `dist/`. |
| `npm run preview` | Preview the production `dist/` bundle locally | Run after `npm run build` to test the production output. |
| `npm test` | Run automated Vitest suite | Executes all OSPF engine, forwarding, persistence, and topology operation tests. |

---

## 🚀 Beginner Quick-Start Guide

### Your First Network Simulation

Follow these steps in the running NetSynapse interface to experience OSPF from scratch:

1. **Launch NetSynapse** and explore the default 4-department enterprise network in `GUIDED LEARNING` mode.
2. **Observe Neighbor Discovery**: Click Chapter **3. OSPF Neighbor Discovery** in the left sidebar and click **`Simulate Hello Discovery`**. Watch `Hello` packets travel across the canvas and inspect `R-HR`'s **`NEIGHBORS`** tab on the right.
3. **Inspect the LSDB**: Click Chapter **5. LSDB Synchronization** → **`Inspect Area 0 LSDB`**. Open the **`LSDB`** tab to see all 4 converged Router-LSAs (`1.1.1.1` through `4.4.4.4`).
4. **Step Through Dijkstra SPF**: Click Chapter **6. Shortest Path First (SPF)** → **`Step Through R-HR SPF`**. Use the step controls in the **`SPF`** tab to watch `R-HR` build its shortest-path tree.
5. **Check the Routing Table**: Click Chapter **7. Routing Table Generation** → **`Inspect R-HR Routing Table`**. In the **`ROUTES`** tab, verify how `R-HR` learns remote subnets via `OSPF`.
6. **Transmit a Packet**: Switch to **`LIVE SIMULATION`** in the top bar. Set **Source Device** to `HR-PC-1 (10.10.1.10)` and **Destination Device** to `FIN-ERP (10.10.3.20)`, then click **`Transmit Simulated Packet`**.
7. **Fail a Backbone Link**: In the **`BACKBONE LINK FAILURE LAB`** on the left, click **`R-IT ↔ R-FIN`** to toggle it to `DOWN`.
8. **Observe Rerouting**: Click **`Transmit Simulated Packet`** again and watch OSPF automatically select the alternate path.
9. **Restore the Connection**: Click **`R-IT ↔ R-FIN`** again to bring the link back `UP` and return traffic to the optimal path.

---

## ⚡ Network Simulation Walkthrough

Here is what happens under the hood when **Human Resources (`HR-PC-1`, `10.10.1.10`)** communicates with **Finance (`FIN-ERP`, `10.10.3.20`)**:

### Stage 1 — Nominal Converged State

All 6 backbone links are `UP` and all routers hold `Full` adjacencies:
- `R-HR` can reach `R-FIN` via `R-IT` (`10 + 10 = 20`) or directly (`25`).
- Dijkstra's SPF chooses the lower-cost path through `R-IT` (OSPF route metric to `10.10.3.0/24` is `21`, including `R-FIN`'s LAN cost of `1`).
- **Forwarding Path (6 hops, OSPF metric 24)**:
  `HR-PC-1` → `SW-HR` → `R-HR` → `R-IT` → `R-FIN` → `SW-FIN` → `FIN-ERP`

### Stage 2 — Link Failure (`R-IT ↔ R-FIN` set to `DOWN`)

When `R-IT ↔ R-FIN` is disabled:
- The canvas displays a **`1 LINK DOWN`** badge and a dashed red `DOWN` link.
- OSPF updates the LSDB and recomputes SPF for every router.
- `R-HR` now selects the direct backup link `R-HR ↔ R-FIN` (link cost `25`).
- **Alternate Path (5 hops, OSPF metric 29)**:
  `HR-PC-1` → `SW-HR` → `R-HR` → `R-FIN` → `SW-FIN` → `FIN-ERP`

### Stage 3 — Link Restoration (`R-IT ↔ R-FIN` set to `UP`)

Re-enabling `R-IT ↔ R-FIN` restores the cost-10 link, triggers OSPF reconvergence, and returns `HR-PC-1 → FIN-ERP` traffic to the optimal 6-hop path (metric 24).

---

## 🧩 System Architecture

NetSynapse runs as a 100% client-side React + TypeScript application. User interactions mutate the topology state, which flows through validation, the deterministic OSPF engine, and the forwarding engine to update the SVG canvas, technical inspector, and playback timeline.

```mermaid
flowchart TB
  UI["React UI Components<br/>(TopologyCanvas, LeftSidebar, RightInspector, BottomTimeline)"]
  APP["Application State & Playback Clock<br/>(src/App.tsx · requestAnimationFrame)"]
  OPS["Topology Mutations<br/>(topologyOps.ts)"]
  VAL["Validation Engine<br/>(validation.ts · ipUtils.ts)"]
  OSPF["OSPF State Machine & Engine<br/>(ospfStateMachine.ts · ospfEngine.ts)"]
  LSDB["Per-Router LSDB & Dijkstra SPF<br/>(Router-LSAs · SPT · Routing Tables)"]
  FWD["Packet Forwarding Engine<br/>(forwarding.ts · L2 & L3 LPM)"]
  STORE["Browser LocalStorage<br/>(persistence.ts)"]

  UI -->|"User actions"| APP
  APP --> OPS
  OPS --> VAL
  VAL -->|"Valid topology"| OSPF
  OSPF --> LSDB
  LSDB -->|"Routes & Protocol Frames"| APP
  APP -->|"Source & Destination"| FWD
  FWD -->|"Hop trace & animated frames"| APP
  APP <-->|"Save / Load / Theme"| STORE
  APP -->|"Rendered state"| UI
```

---

## 🛠️ Technology Stack

| Technology | Version | Purpose in NetSynapse |
| --- | --- | --- |
| **React** | `^19.0.0` | Component-based UI for workspace modes, sidebars, inspectors, and timeline. |
| **TypeScript** | `^5.7.2` | Strict static typing across topology models, IPv4 math, OSPF states, and UI props. |
| **Vite** | `^6.1.0` | Fast local development server (`vite`) and production bundler (`vite build`). |
| **SVG** | Native Web | Interactive network topology canvas, links, cost badges, and animated packets. |
| **CSS** | Native Web | Dual **Dark Blueprint** and **Light Paper** themes, responsive layout, and typography. |
| **Lucide React** | `^0.475.0` | Consistent UI iconography across toolbars, device palettes, and controls. |
| **Vitest** | `^3.0.5` | Automated unit and integration testing for the OSPF and persistence engines. |
| **LocalStorage** | Web Storage API | Client-side persistence for saved topologies and theme preferences. |

---

## 📂 Project Structure

```text
NetSynapse/
├── docs/
│   ├── assets/
│   │   └── screenshots/              # Verified v1.0 WebP screenshots & SVG emblem
│   ├── research/
│   │   └── REFERENCE_ANALYSIS.md     # Visual & architectural design reference
│   ├── PROJECT_STATUS.md             # Stable v1.0 completion summary
│   └── QA_ACCEPTANCE.md              # Independent browser & automated QA report
├── src/
│   ├── components/
│   │   ├── BottomTimeline.tsx        # Synchronized playback & protocol/data event log
│   │   ├── DeviceIcon.tsx            # SVG icons for routers, switches, PCs, servers
│   │   ├── LeftSidebar.tsx           # Guided Curriculum, Designer Palette, Simulation Lab
│   │   ├── RightInspector.tsx        # Overview/Edit, Neighbors, LSDB, SPF, Routes tabs
│   │   └── TopologyCanvas.tsx        # Interactive SVG canvas, zoom/pan/fit, packet animation
│   ├── data/
│   │   └── learningChapters.ts       # 9 Guided Learning chapters & action triggers
│   ├── engine/
│   │   ├── __tests__/                # Vitest automated test suites
│   │   ├── enterpriseTemplate.ts     # Default 4-department enterprise topology
│   │   ├── forwarding.ts             # L2 switch forwarding & L3 LPM packet routing
│   │   ├── ipUtils.ts                # IPv4 parsing, CIDR math, longest-prefix match
│   │   ├── ospfEngine.ts             # OSPF engine facade & LSDB/SPF/routing helpers
│   │   ├── ospfStateMachine.ts       # Progressive neighbor states & timeline frames
│   │   ├── persistence.ts            # LocalStorage save/load with quota handling
│   │   ├── topologyOps.ts            # Safe device/link/department mutations
│   │   ├── types.ts                  # Shared TypeScript interfaces
│   │   └── validation.ts             # IPv4, Router ID, gateway & subnet validation
│   ├── App.tsx                       # Main workspace layout, state & animation clock
│   ├── index.css                     # Dark Blueprint & Light Paper design tokens
│   └── main.tsx                      # React application entry point
├── index.html                        # HTML entry point
├── package.json                      # Scripts & verified dependencies
├── tsconfig.json                     # TypeScript configuration
├── vite.config.ts                    # Vite build configuration
└── README.md                         # Project documentation
```

---

## 🧪 Testing and Reliability

NetSynapse's simulation logic and UI workflows are backed by both automated tests and documented browser acceptance testing:

- **Automated Test Suite (`npm test`)**: **12 / 12 tests passing** across 2 Vitest files:
  - `src/engine/__tests__/ospfEngine.test.ts` (7 tests): OSPF convergence, Router-LSAs, Dijkstra SPF cost selection, L3 longest-prefix-match forwarding, egress router hop trace, link failure rerouting, and unreachable LAN detection.
  - `src/engine/__tests__/persistenceAndOps.test.ts` (5 tests): LocalStorage save/load, `QuotaExceededError` handling, topology mutations, validation checks, and stale-selection repair.
- **Production Build (`npm run build`)**: `tsc -b && vite build` succeeds cleanly with zero TypeScript errors.
- **Browser Acceptance QA**: 46 frontend control groups and end-to-end custom topology scenarios were verified in a live browser across `1920×1080`, `1440×900`, `1280×800`, and `1024×700` viewports in both themes (see [docs/QA_ACCEPTANCE.md](docs/QA_ACCEPTANCE.md)).

---

## 🔧 Troubleshooting

| Issue | Likely Cause | Safe Solution |
| --- | --- | --- |
| `node: command not found` or `npm: command not found` | Node.js is not installed or terminal was not restarted after install. | Install Node.js LTS from [nodejs.org](https://nodejs.org/), then open a new terminal window. |
| `git: command not found` | Git is not installed on the system. | Install Git from [git-scm.com](https://git-scm.com/) or use the [ZIP installation method](#-alternative-installation-without-git-zip-download). |
| `npm install` fails with EACCES / permission errors | Global npm cache permission issue or unsupported Node.js version. | Check `node --version` (use Node 18+/20 LTS/22 LTS) and avoid running `npm install` with `sudo`. |
| PowerShell blocks `npm` scripts on Windows | Windows PowerShell default execution policy restricts `.ps1` wrappers. | Use **Command Prompt (`cmd`)** or run `npm.cmd install` and `npm.cmd run dev`. |
| Port `5173` already in use | Another Vite server or app is using port `5173`. | Vite automatically picks the next available port (e.g., `5174`, `5175`). Open the exact URL printed in your terminal. |
| Browser cannot connect to `localhost` | The dev server was stopped or closed. | Ensure `npm run dev` is still running in your terminal and check the exact port number printed. |
| Blank page or runtime error in browser | Corrupted build cache or unsupported legacy browser. | Hard-refresh the page, test in a modern Chromium/Firefox/Safari browser, or run `npm run build` to verify TypeScript compilation. |
| Validation error: invalid IP / gateway | A custom device has a duplicate IP, wrong `/30` or `/24` subnet, or missing gateway. | Open the `VALIDATION` panel in `NETWORK DESIGNER` and click the flagged device to fix its IP/prefix or gateway. |
| Packet reports `Unreachable` | A LAN uplink is down, a router is isolated, or OSPF is disabled on a required link. | Check `BACKBONE LINK FAILURE LAB` or verify all routers have `OSPF STATE` enabled and valid adjacencies. |
| Saved topology missing | Browser storage was cleared or using a different browser/incognito profile. | Open NetSynapse in the same browser profile. *(Warning: clearing site data/LocalStorage permanently deletes locally saved topologies.)* |

---

## ❓ Frequently Asked Questions

<details>
<summary><b>Do I need Cisco Packet Tracer to run NetSynapse?</b></summary>
No. NetSynapse runs completely in your web browser using React, TypeScript, and SVG.
</details>

<details>
<summary><b>Can I run NetSynapse on Windows, macOS, and Linux?</b></summary>
Yes. Any OS capable of running a supported Node.js version (18+ / 20 LTS / 22 LTS) and a modern web browser can run NetSynapse locally.
</details>

<details>
<summary><b>Does it require an internet connection or API keys after installation?</b></summary>
No. Once `npm install` finishes downloading dependencies, NetSynapse runs 100% locally offline with no external APIs or keys.
</details>

<details>
<summary><b>Can I create and save my own custom network?</b></summary>
Yes. Use <b>Network Designer</b> to add devices, create departments, wire links, and save your topology to browser <code>LocalStorage</code>.
</details>

<details>
<summary><b>Is this a real OSPF router emulator?</b></summary>
No. NetSynapse is an educational simulator designed to teach OSPF Area 0 concepts clearly; it does not emulate IOS/Junos CLIs or full RFC 2328 binary packets.
</details>

---

## 🎓 Educational Scope and Limitations

To keep the learning experience focused and approachable, NetSynapse v1.0 models a **single-area OSPF Area 0 (`0.0.0.0`)** enterprise network with the following intentional boundaries:

- **Single Area Only**: Multi-area OSPF (`Area 1`, `Area 2`, ABR/ASBR route summarization) is not modeled.
- **Simplified Point-to-Point Backbone Links**: Router-to-router links form direct P2P adjacencies without DR/BDR election on broadcast segments.
- **Single Best Path (No ECMP)**: Dijkstra's SPF selects one deterministic shortest path rather than load-balancing across equal-cost paths.
- **Deterministic Convergence**: LSDB flooding and SPF recalculation occur deterministically on topology/state changes rather than simulating real-time Hello/Dead timers.
- **Transparent L2 Switching**: Departmental switches forward frames within their local LAN without STP or 802.1Q VLAN tagging.

---

## 📚 Additional Documentation

- [Independent QA Acceptance Report](docs/QA_ACCEPTANCE.md) — Detailed control matrix and resolved defect log.
- [Project Status Summary](docs/PROJECT_STATUS.md) — Architecture and v1.0 milestone summary.
- [Visual & Design Reference Analysis](docs/research/REFERENCE_ANALYSIS.md) — Blueprint UI tokens and layout rationale.

---

## 👨‍💻 Author & Acknowledgments

**Tirtha Roy**
Project Developer & Maintainer
[GitHub — @roy-tirtha](https://github.com/roy-tirtha)

### 🎨 Design Inspiration

Special acknowledgment to the following projects for inspiring NetSynapse's visual language and interactive educational experience:

- [Protocol Explorer](https://protocol-explorer-alpha.vercel.app) — Interactive network protocol visualization.
- [Designed to Scale](https://designed-to-scale.vercel.app) — Technical illustrations and blueprint-inspired system design.

### 🧩 Open-Source Technologies

Built using [React](https://react.dev), [TypeScript](https://www.typescriptlang.org), [Vite](https://vite.dev), [Lucide](https://lucide.dev) and [Vitest](https://vitest.dev).

---

## 📜 License

NetSynapse is licensed under the MIT License, allowing you to use, study, modify and distribute the software subject to its license terms.

Copyright © 2026 Tirtha Roy

See the [LICENSE](LICENSE) file for full details.

---

<p align="center">
  Built with curiosity, creativity and a passion for computer networking. 🌐
</p>
