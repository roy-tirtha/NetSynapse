# NetSynapse — Deep Reference Visualization & Animation Research Report

**Research Date:** 2026-12-17  
**Primary Reference:** [`https://protocol-explorer-alpha.vercel.app`](https://protocol-explorer-alpha.vercel.app) (`Protocol Explorer · Learn how the internet works`, by `@DilumSanjaya`)  
**Secondary Reference:** [`https://designed-to-scale.vercel.app`](https://designed-to-scale.vercel.app) (`How a Request Travels · System Design`, by `@DilumSanjaya`)  
**Target Codebase (Read-Only Inspection):** `/Users/someone/Developer/university_projects/NetSynapse` at checkpoint `e490db49078a93c3eebc865f2c43fbd29e86dbb6`  
**Scope:** Research-only investigation. No application source code, networking logic, UI components, or existing NetSynapse functionality was modified.

---

## 1. Reference Visualization Anatomy

### 1.1 Protocol Explorer (Primary Reference)
Protocol Explorer is a **vanilla TypeScript/DOM + inline SVG** web application (no React, no `<canvas>`, no WebGL, no third-party animation or diagramming library such as GSAP, Framer Motion, or D3).

Its workspace is a 4-panel CSS Grid/Flex shell (`div.shell` → `header.topbar`, `main.workspace`):
1. **Top Header (`header.topbar`)**: Brand cube logo + title, 7-button `OSI LAYER` indicator (`1`–`7`), `Search protocols (⌘ K)` trigger, layout mode toggles (`Protocol list`, `Diagram only`, `Fullscreen`, `Keyboard shortcuts`), author credit, language selector (`EN` + RTL support), and Light/Dark theme toggle.
2. **Left Sidebar (`aside.sidebar`)**: Category tabs (`ALL 39`, `CORE 11`, `APPLICATION 19`, `SECURITY 9`) and expandable protocol list; selecting a protocol expands its numbered step list with staggered CSS/WAAPI indicators.
3. **Center Simulation Stage (`section.simulation`)**:
   - Top-left floating segmented toggle (`div.view-switch`): `NETWORK` vs `SEQUENCE`.
   - `svg.network` (isometric topology diagram, `position: absolute; inset: 0; width: 100%; height: 100%`).
   - `div.sequence` (`position: absolute; inset: 0; z-index: 2`, overlaid with `opacity`/`visibility` 0.3s transition when `.simulation.is-sequence` is active), containing sticky `.seq-head` and scrollable `.seq-scroll > svg.seq-svg`.
   - Note: On initial load of `https://protocol-explorer-alpha.vercel.app/`, HTTP opens in `SEQUENCE` view by default; clicking `NETWORK` switches to the isometric diagram.
4. **Right Inspector (`aside.overview`)**: Contextually displays `PROTOCOL OVERVIEW` (before start), `STEP DETAILS` (with active packet summary card during playback), or `LESSON SUMMARY` (`LESSON COMPLETE`).
5. **Bottom Packet Flow (`section.packets`)**: Protocol color legend, speed selector (`1×`), transport controls (`<` Previous, `PLAY`/`PAUSE`/`REPLAY`, `STEP`, `RESET`), and a Wireshark-style packet table (`NO.`, `TIME`, `SOURCE`, `DESTINATION`, `PROTOCOL`, `INFO`, `SIZE`) with a clickable Packet Frame/Hex Inspector (`div.inspector`).

### 1.2 Designed to Scale (Secondary Reference)
Designed to Scale is a modular Vite SPA (`index-CYJ8TvT2.js`, lazy-loading `practice`, `blueprints`, `cheatsheets`) built around a class-based SVG stage (`class gp`) that renders `svg.stage-svg` with 6 ordered `<g>` layers (`layer-floor`, `layer-links`, `layer-packets`, `layer-ents`, `layer-over`, `layer-hud`) and an automatic camera + HUD-docking planner (`planFor`) plus interactive manual zoom/pan gestures (`gestures()`).

---

## 2. Actual Rendering Architecture

### 2.1 Technology & Scene Graph
- **Rendering Engine**: Pure **SVG (`http://www.w3.org/2000/svg`)** manipulated via direct DOM APIs (`createElementNS`, `setAttribute`) and `requestAnimationFrame` (`nt()`), supplemented by Web Animations API (`element.animate()`) for UI/sequence reveals and CSS transitions/keyframes for lanes and URL bar states.
- **Zero `<canvas>` / WebGL**: Confirmed `0` `<canvas>` elements in live DOM and zero canvas/WebGL calls in exported JS bundles.
- **Layer Ordering in `svg.network`** (back-to-front painter's order):
  1. `<defs>`: Arrowhead markers (`#head-idle`, `#head-navy`, `#head-blue`, `#head-green`, `#head-amber`, `#head-violet`, `#head-teal`, `#head-slate`), `#iso-grid` pattern, `#grid-vignette` radial gradient, `#shadow-fade` / `#shadow-round` shadow gradients, `#face-top` / `#face-left` / `#face-right` directional face gradients.
  2. `<rect x="-500" y="-500" width="1900" height="1500" fill="url(#iso-grid)"/>`: Isometric background grid.
  3. `<rect x="-500" y="-500" width="1900" height="1500" fill="url(#grid-vignette)"/>`: Edge-fading vignette mask.
  4. `<g class="lanes">`: Pre-built directed `<path class="lane" data-lane="src>dst">` elements for all 50+ directional lanes.
  5. `<g class="pulse-layer">`: Transient expanding arrival/boot rings (`<circle>`).
  6. **21 `<g class="node" data-node="...">` groups**: Drawn in explicit painter's order so overlapping foreground devices/labels (`router`, `remote`) render after neighboring devices (`client`, `switch`, `peer`).
  7. `<g class="packet-layer">`: Active in-flight `<g class="packet">` groups, breadcrumb trail `<circle>` elements, and `.drop-cross` (`✕`) markers.
  8. `<g class="note-layer">`: Transient callout speech-bubbles (`<g class="note">`, e.g., `...:53:10 IS ON PORT 1`).

### 2.2 Projection Math: True Isometric vs. 2D Positioned
**Key finding:** Both references use **genuine programmatic isometric/dimetric 3D-to-2D projection functions** to construct every hardware illustration from 3D box/face primitives, rather than hand-drawn 2D icons or CSS 3D transforms:

- **Protocol Explorer (`bn(cx, cy)`)**:
  $$\text{iso}(s, n, o) = \big[cx + (s - n)\cos(30^\circ),\; cy + (s + n)\cdot 0.5 - o\big]$$
  where $\cos(\pi/6) \approx 0.8660254$, $\sin(\pi/6) = 0.5$, $(s, n)$ are horizontal isometric axes, and $o$ is vertical height ($z$).
  - Face mapper `Vs(fn, x, y, z, w, d, h)` exposes `.top(u, v)`, `.left(u, v)`, and `.right(u, v)` local 2D coordinate systems on each 3D box face so ports, grilles, screens, keyboards, and PCB traces are projected onto the exact tilted plane of that face.
  - Box builder `pt(...)` emits 3 `<polygon>` faces (`top`, `left`, `right`) with directional linear gradients (`#face-top`, `#face-left`, `#face-right`), `stroke: var(--k-line-1b3fae)`, `stroke-width: 1.7–2.3`, `stroke-linejoin: round`.
  - **Scene Placement**: Individual devices are constructed in true 30° isometric space around their anchor `(cx, cy)` and positioned on the 2D SVG canvas (`Ii` / `aa` tables). The Internet Cloud (`tw`) is the sole non-isometric-box illustration, built from 10 overlapping `<circle>` primitives clipped for cel-shading plus a 2D globe wireframe.

- **Designed to Scale (`j(x, y, z)`)**:
  $$\text{dimetric}(x, y, z) = \big[\text{round}(14(x + y)),\; \text{round}(7(x - y) - z)\big]$$
  Uses a **2:1 dimetric projection** ($\arctan(0.5) \approx 26.565^\circ$) and applies SVG `matrix(1 -0.5 0 1 rx ry)` / `Lr(...)` to project text/icons directly onto isometric planes.

---

## 3. Hardware Illustration Research

All Protocol Explorer hardware graphics are generated by dedicated functions in `pe_pretty.js` (lines 950–1061) using `bn(e, t)`, `Vs(...)`, `pt(...)`, `V(...)` (projected quad), `yn(...)` (28-gon projected circle), `Tt(...)` (projected polyline), and `vn(...)` (projected ground shadow polygon):

| Device | Generator | 3D Dimensions $(w \times d \times h)$ | Construction & Technical Details |
|---|---|---|---|
| **Client Laptop** | `fh(240, 446)` | Base `56 × 86 × 5`; Lid `82 × 64` | Base with 6×14 projected keyboard grid (`stroke-width: 0.9`) and trackpad (`13 × 30`). Screen lid leans back (`d = 3` slant over `c = 64` height) with bezel, browser address bar strip, and `.screen-content` wireframe (hero block + 4 `pathLength="1"` text lines animated on page render). Floating `.url-holder` at `(60, 334)` with dashed `.url-leader`, globe/lock icon, typing caret, and animated checkmark. |
| **Router** | `eo(440, 339)` | `70 × 70 × 33` | Isometric box (`sw: 2.2`). Top has 4 status LEDs + power indicator. Left face has power symbol (`yn` circle + bar) and WAN/port recess. Right face has recessed 4-port LAN bay (`52 × 15` / `44 × 9`) with 3 horizontal port divider lines. Optional antenna (`ellipse` base + tapered `path` mast `h=40` + `circle` tip `r=4`). ISP/Transit/Hosting/BNG routers omit antenna (`{ antenna: false }`). |
| **Switch** | `Zy(262, 314)` | `84 × 38 × 13` | Wide low-profile 1U rack chassis (`sw: 2.1`). Left face has power ring + **8 individual RJ-45 ports** (`p = 0..7` spaced `8.7` units apart) with top-edge link LEDs aligned to each port. Top has recessed vent outline; right face has 3 side vents. |
| **DNS Resolver / Server Stack** | `to(701, 185)` | 3 stacked units `40.5 × 40.5 × 13.6`, `2.9` gap | Inner dark-blue core (`--k-fill-2f55c2` / `--k-fill-24479f`) visible between the 3 stacked blades. Front-left face has cyan/light-blue status bars (`--k-fill-5ed6ea`); top unit has an isometric `8 × 8` micro-grid (`Xy` step `2.6`). Reused for `dns`, `root`, `tld`, `auth`, `relay`, `lan`/`nas`. |
| **Web / App / Mail Server** | `Li(812, 203)` | `56.6 × 56.6 × 70` | Tall vertical tower (`sw: 2.3`). Top has 16-slat cooling grille. Left face has 3 horizontal drive/blade bays (`17` tall) with blue indicator bars. Right face has stylized **PCB circuit traces** (two chip rectangles + right-angle bus lines + terminal solder pad `r=2.6`). |
| **Internet Cloud** | `tw(728, 460)` | Span `~144 × 80` | 10 overlapping `<circle>` primitives. Base layer stroked at `stroke-width: 4.6`, clipped by `<clipPath id="cloud-clip">` with a shifted inner shadow (`fill: --k-fill-e3eaf8`) and highlight (`+3, -4`, `fill: --k-fill-fdfdff`) for cel-shaded depth. Centered globe (`r = 19.5`) with meridian ellipse, equator, and curved parallels. Grounded by `<ellipse class="iso-shadow round" rx="80" ry="10">`. |
| **IP Camera / TV + STB** | `Jy`, `ew` | Cam `62 × 30 × 26`; TV `82 × 6 × 52` + STB `46 × 26 × 9` | Camera on pedestal + baseplate with multi-ring lens (`r=9.5, 6, 2.4`) and cooling fins. TV on stand with screen wireframe + separate foreground set-top box (`stb`). |

**Lighting & Depth**: Consistent top-left illumination: top faces use `#face-top` (`#f8fbff` → `#e6eefc` in light mode), left faces `#face-left` (`#eff5ff` → `#dae5fb`), right faces `#face-right` (`#e0eafc` → `#c7d7f6`), plus directional ground shadows (`#shadow-fade` at 30%→0% opacity).

**Device Interactions**: Neither `g.node` nor `g.device` has hover, tooltip, or click handlers in Protocol Explorer (verified both in `pe_pretty.js` and live browser testing: `routerHoverChangedSvg: false`, `routerClickChangedSvg: false`).

---

## 4. Grid & Coordinate System

- **Protocol Explorer**:
  - **World Coordinate Space**: Fixed 2D SVG coordinate space spanning roughly `x: [60, 1250]`, `y: [100, 620]`, with overview `viewBox` constant `sw = [45, 66, 810, 490]` (dynamically fitted via `lt("full")` to `59.00 -3.41 850.66 628.44` at `1440×900`).
  - **Isometric Background Grid**: `<pattern id="iso-grid" width="62.354" height="36" patternUnits="userSpaceOnUse" x="9" y="4">` with `<path d="M0,0 L62.354,36 M62.354,0 L0,36" stroke="var(--k-line-e4eaf5)" stroke-width="1"/>`. Because $62.354 / 36 \approx \sqrt{3}$, the pattern forms an exact $30^\circ$ isometric diamond lattice.
  - **Vignette**: `<radialGradient id="grid-vignette" cx="450" cy="311" r="560">` fades the grid to `--k-fill-fefeff` (or dark `--panel`) at the perimeter.
  - **Dynamic Label Scaling (`v()` / `Z()`)**: When the SVG viewport width drops below `HS = 700px`, `be = Math.min(1.8, Math.max(1, 700 / width))` scales `.node-label` groups around their `data-origin` anchor (`left-bottom`, `right-top`, etc.) and inserts a translucent `.label-plate` `<rect>` behind text so labels remain legible on narrow/mobile screens.
- **Designed to Scale**:
  - Uses `<pattern id="iso-grid">` masked by `<mask id="grid-mask">` with `<radialGradient id="grid-fade">` whose `cx`, `cy`, `r` and `gradientTransform="scale(1 0.6)"` are dynamically updated on every `setCam()` call to follow the active camera viewport.

---

## 5. Network Layout Principles

- **Protocol Explorer**:
  - **Shared Master Topology**: All 21 possible node IDs (`Pw`) and 50+ directional lanes (`aa`) have fixed world coordinates. Each protocol lesson declares its active subset `lesson.nodes` (e.g., HTTP uses 5 nodes: `client`, `router`, `dns`, `internet`, `web`; Ethernet uses 4: `client`, `switch`, `lan` [labeled `NAS`], `router`).
  - **Dual-Lane Routing (`aa` & `qe()`)**: Forward and return paths between two devices are **parallel offset lines** separated by `2 * r = 11` SVG units (`r = 5.5` perpendicular normal offset in `qe()`), preventing bidirectional packets and arrowheads from colliding.
  - **Multi-Hop Path Table (`nw`)**: Logical end-to-end transmissions (e.g., `client>web`) map to ordered arrays of physical lane segments (`["client>router", "router>internet", "internet>web"]`).
  - **Painter's Order**: Nodes are ordered in `kw()` so foreground devices (`router`, `remote`) and their labels draw after background neighbors (`client`, `switch`, `peer`), avoiding label occlusion.

---

## 6. Complete Camera Behavior Analysis

### 6.1 Mechanism
Protocol Explorer animates the camera **exclusively by interpolating `svg.network`'s `viewBox` attribute** (`[x, y, width, height]`) via `requestAnimationFrame` (`ue()` in `pe_pretty.js` lines 2500–2516). It does **not** use CSS `transform` or SVG `<g transform>` for camera motion.

### 6.2 Target Calculation (`lt(frameName)`)
1. Every step event of type `focus`, `show`, or `camera` specifies a named `frame` key (e.g., `"client"`, `"local"`, `"lookup"`, `"full"`).
2. `Th[frame]` returns the list of node IDs belonging to that scene region, filtered to nodes active in the current lesson (`m`).
3. `De(nodeId, includeUrlBar)` computes each node's bounding box (including transformed `.node-label`, excluding `.url-holder` unless `frame === "client"`).
4. The union bounding box is padded by `gr = 14` SVG units on all sides.
5. `Ie(topInset)` computes scale `s = Math.min(vw / E, availableH / F, vw / MS)` where `MS = 470` (maximum zoom-in caps the visible world width to `>= 470` units, preventing extreme zoom on a single laptop), and centers the box in the viewport.
6. **UI Overlap Avoidance**: `lt()` checks if any framed node's projected screen box overlaps the floating `.view-switch` (`NETWORK` / `SEQUENCE`) pill; if so, it recomputes `Ie(U.bottom + 4)` to push the framed nodes below the toggle bar!

### 6.3 Observed Camera Behaviors
- **Initial / Overview**: `59.00 -3.41 850.66 628.44` (full lesson topology).
- **Automatic Zoom-In / Pan**: Triggered by `focus`, `show`, or `camera` events — e.g., HTTP Step 1 zooms to `-41.26 265.19 470.00 347.22` (`client`), then pans to `57.12 222.88 484.79 358.14` (`local`: Client + Router); Step 2 zooms out to `59.00 48.93 775.00 572.55` (`lookup`); Step 3 returns to `59.00 -3.44 850.66 628.44` (`full`).
- **Packet Tracking**: Camera does **not** continuously chase moving packets; it frames the **predefined region (`Th[frame]`)** before packets depart.
- **Pause / Resume**: `PAUSING` freezes `nt()` (`fo = true`), halting any active `viewBox` interpolation and mid-flight packet immediately; `PLAY` resumes from the exact frozen progress.
- **Step / Reset / Resize**:
  - `STEP`: Runs the next event (including its camera `viewBox` transition) and stops without auto-advancing.
  - `RESET`: Cancels active timers (`L()`), resets `r = 0`, and `morph()` smoothly eases `viewBox` back to overview (`Gi * 0.8 = 880ms`).
  - `ResizeObserver`: Calls `Le()`, cancelling any active camera tween and snapping `viewBox` immediately to `lt(N)`.
- **Manual Zoom & Pan**: **Not supported** in Protocol Explorer (wheel and drag produce zero `viewBox` change). By contrast, **Designed to Scale** (`gp.gestures()`) supports `Ctrl/Cmd + Wheel` zoom (`zoomAt`), `dblclick` 2× zoom toggle (`toggleZoomAt`), drag-to-pan when zoomed (`panBy`), and pinch-zoom with `360ms` `inOut` cubic blend (`setView`).

---

## 7. Complete Packet Animation Analysis

### 7.1 Packet Graphical Composition (`C0()`)
Each in-flight packet is an SVG `<g class="packet">` inside `g.packet-layer`:
- **Outer Halo**: `<circle r="13" opacity="0.18">` in protocol color `gs[color]`.
- **Core Dot**: `<circle r="6" stroke="var(--panel)" stroke-width="2">` in `gs[color]`.
- **Protocol Palette (`gs`)**: `blue: #1f6fe8` (DNS), `green: #12a56b` (TCP), `amber: #f2ac0a` (HTTP Request), `violet: #7656e0` (HTTP Response), `teal: #0e95a3`, `slate: #5d6f95` (ARP), `navy: #0b3aa8`.
- **Floating Tag (`g.packet-tag`, `translate(0 -16) scale(O)`)**:
  - Solid colored header `<rect height="22" rx="3">` with bold uppercase label (`SYN`, `DNS QUERY`, `GET /`, `ARP REQUEST`) + optional padlock icon (`packet-lock`) for encrypted payloads.
  - White/panel bordered payload `<rect class="packet-body" rx="3">` below it (`height = fields.length * 15 + 13`) showing field summary lines (`seq=0`, `flooded: port 2`, `A? www.example.com`).
- **Breadcrumb Trail**: 3 separate `<circle>` elements behind the packet at arc-length offsets `np = [10, 20, 30]` SVG units along the active segment, with radii `[3.6, 2.6, 1.6]` and opacities `[0.45, 0.33, 0.21]`.

### 7.2 Movement, Speed & Effects (`fc()`, `$0()`, `L0()`)
- **Path & Speed**: Driven by `requestAnimationFrame` (`nt()`). Linear interpolation `Tr(segment, t)` along each lane segment in `nw[from>to]`. Base speed `tp = 0.21` SVG units/ms (`210 px/s`, or `2.4×` faster when `quick: true`), multiplied by user speed `Mr` (`1×`, etc.).
- **Spawn & Despawn**: Scales from `0 → 1` with back-overshoot easing `Sr(t)` over `220ms` (`140ms` quick); shrinks `1 → 0` with cubic-in `_o(t)` over `180ms` on arrival.
- **Intermediate Hop Bounce**: On arriving at each intermediate device (e.g., Router), `Et()` bounces the device `y` by `-5 * sin(π * t)` over `340ms`, followed by a `DS = 140ms` (`40ms` quick) pause before the next hop.
- **Final Arrival Pulse**: `Jr()` spawns an expanding ring (`r: 14 → 60`, `opacity: 0.6 → 0`, `stroke-width: 2`) in `g.pulse-layer` over `700ms`.
- **Packet Loss (`L0()`)**: Stops at `55%` of the segment containing `"internet"`, spawns a `.drop-cross` (`✕`, `Sr` scale-in), drops the packet `+26 * _o(t)` downward while fading opacity `1 → 0` over `520ms`, holds `500ms`, then fades out the `✕` over `250ms`.
- **Link Highlighting**: All forward lanes in the route receive `.is-active` (`stroke: gs[color]`, `stroke-width: 2.4`, `marker-end: url(#head-<color>)`, CSS `lane-flow` dash animation `0.55s linear infinite`). Reference-counted via `An[lane]` so simultaneous packets on shared lanes don't prematurely un-highlight a lane.
- **Simultaneous Packets (`$0()`)**: `type: "stream"` launches multiple `fc()` coroutines via `Promise.all()`, staggered by `spacing` (`480ms` default, or `0ms` for simultaneous ARP flooding in Ethernet Step 2).

---

## 8. Simulation & Animation Synchronization

- **Single Event Timeline (`jS()`)**: Every lesson compiles into a flat array `o` of typed events (`focus`, `type-url`, `show`, `camera`, `packet`, `stream`, `render`, `note`, `label`), each tagged with its `step` index.
- **Unified Clock**:
  - `nt()` accumulates `a += (now - prev) * Mr` only when `!fo` (not paused).
  - `wn` (`Ko` Set) simultaneously sets `playbackRate = Mr` and calls `.pause()`/`.play()` on all tracked Web Animations API (`Animation`) instances.
- **Cancellation & Instant Scrubbing**: Each run uses a `{ cancelled: false }` token. `reset()` or `jump(step)` cancels the token, calls `t.clear()`, replays `o.slice(0, r)` synchronously via `t.apply()`, and calls `t.morph()` to smoothly transition the diagram to the target state.

---

## 9. Network vs. Sequence View Analysis

- **Purpose**: `NETWORK` visualizes spatial topology, physical hops (Router, Switch, Internet), queuing/forwarding, and simultaneous flooding; `SEQUENCE` visualizes protocol timing, causal message ordering, RTT gaps, and endpoint-to-endpoint exchanges.
- **Rendering**: `div.sequence` contains `.seq-head` (horizontally synced endpoint headers) and `.seq-scroll > svg.seq-svg`. Vertical dashed lifelines (`seq-life`) represent **logical endpoints only** (e.g., HTTP shows `Client`, `DNS Resolver`, `Web Server`, omitting Router and Internet). Arrows slope downward from `(x_from, ySent)` to `(x_to, yArrived)` based on `lesson.latency`. Long time gaps insert wavy `.seq-break` bands (`Dw()`).
- **Shared State & Switching**: Both views are driven by the exact same `jS()` state object (`y()`). Switching `NETWORK ↔ SEQUENCE` (`a0` / `setMode()`) **preserves the active step, Packet Flow table rows, and play/pause state**; if playing, playback continues uninterrupted. If switching to `SEQUENCE` mid-animation, `d.finish = true; d.cancelled = true` fast-completes the current Network animation and applies its end state to Sequence.
- **Independent Camera**: `NETWORK` uses animated SVG `viewBox` framing; `SEQUENCE` uses native `overflow: auto` scrolling (`.seq-scroll`) with JS-synced horizontal header scroll (`Fu()`).

---

## 10. Observed Timings, Easing & Transformations

| Target | Duration | Easing / Curve | Mechanism |
|---|---|---|---|
| Camera `viewBox` (`Gi`) | `1100ms` (`880ms` reset morph) | `GS(t)`: cubic in-out (`4t³` / `1 - (-2t+2)³/2`) | `requestAnimationFrame` (`ue()`) |
| Device enter (`At`) | `650ms` (`-46px` Y drop-in) | `Sr(t)`: back-out (`1 + 2.2(t-1)³ + 1.2(t-1)²`) | `requestAnimationFrame` |
| Device exit (`ko`) | `380ms` (`-30px` Y lift-out) | `_o(t)`: cubic-in (`t³`) | `requestAnimationFrame` |
| Device hop bounce (`Et`) | `340ms` (`-5px` Y) | `Math.sin(π * t)` | `requestAnimationFrame` |
| Lane draw-in / out (`pc`) | `520ms` in / `300ms` out | `ap(t)` cubic-out / `_o(t)` cubic-in | `requestAnimationFrame` |
| Active lane dash flow | `550ms` infinite loop | `linear` | CSS `@keyframes lane-flow` |
| Packet speed (`tp`) | `len / 0.21` ms (`2.4×` if `quick`) | Linear along segment | `requestAnimationFrame` |
| Packet spawn / despawn | `220ms` (`140ms` quick) / `180ms` | `Sr(t)` back-out / `_o(t)` cubic-in | `requestAnimationFrame` |
| Arrival pulse (`Jr`) | `700ms` (`r: 14 → 60`) | Linear radius & opacity fade | `requestAnimationFrame` |
| Inter-event / inter-step pause | `450ms` / `1100ms` (Network); `260ms` / `650ms` (Seq) | Timer (`Se()`) | `requestAnimationFrame` |
| Sequence arrow draw (`Ni`) | `620ms` (`320ms` quick) | `Ws = cubic-bezier(0.16, 1, 0.3, 1)` | Web Animations API (`strokeDashoffset`) |
| View switch (`NETWORK ↔ SEQ`) | `300ms` | CSS default ease | CSS `opacity` + `visibility` |
| Designed to Scale manual zoom | `360ms` | `Df.inOut` (cubic in-out) | `requestAnimationFrame` (`setView`) |

**Reduced Motion**: `Ne()` checks `window.matchMedia("(prefers-reduced-motion: reduce)").matches`. Web Animations API transitions (`ep`, `gl`, `Ni`, `Eh`), smooth scrolling (`Ru`), and `document.startViewTransition` skip animation when `Ne()` is true; however, `nt()` (`requestAnimationFrame` packet/camera loop) still runs.

---

## 11. Reference vs. NetSynapse Comparison

| Dimension | Protocol Explorer (Reference) | NetSynapse (`e490db4`) |
|---|---|---|
| **Rendering** | Vanilla DOM + SVG (`svg.network`) | React 18 + SVG (`TopologyCanvas.tsx`, `viewBox="0 0 1000 600"`) |
| **Projection & Devices** | True 30° isometric (`bn()`) 3D box primitives with 3-face gradient shading, port/LED details, and ground shadows | Flat 2D schematic `36×36` SVG icons (`DeviceIcon.tsx`) centered at `(device.x, device.y)` |
| **Background Grid** | 30° isometric diamond `<pattern width="62.354" height="36">` + radial vignette | Orthogonal 40×40px `<pattern id="blueprintGrid">` |
| **Network Layout** | Fixed curated coordinates (`Ii`), dual offset lanes (`aa`, `±5.5` units), static painter's order | User-editable / template coordinates (`enterpriseTemplate.ts`), single link `<line>` per link, department dashed zones |
| **Camera** | Auto-framing `viewBox` interpolation (`1100ms` cubic in-out) per step; no manual pan/zoom | Manual pan (drag) + zoom buttons (`0.5×–2.0×`) + manual `Fit` (`<g transform>` on `worldRef`); no auto-camera |
| **Packet Animation** | Halo + dot + 3-circle breadcrumb trail + stacked label/payload badge + lane dash flow + hop bounce + arrival pulse | Single colored circle + pill badge (`ICMP` / `DROP` / OSPF phase) linearly interpolated along `pathDeviceIds` |
| **Views** | `NETWORK` + `SEQUENCE` + Wireshark table + Hex Inspector | Topology Canvas + Right Inspector (LSDB/SPF/Routing) + Bottom Timeline |
| **Interactions** | Read-only diagram (no drag, no device click/hover) | Full interactive editor: drag devices, click-to-select, connect mode, link/device editing |

---

## 12. Potential Integration Approaches & Risks

1. **Isometric Device Graphics without Breaking Editor Coordinates**:
   - *Approach*: Keep NetSynapse's logical `(device.x, device.y)` in the `1000×600` world coordinate system as the ground-plane anchor, and render custom 30° isometric SVG illustrations centered/anchored at `(0, 0)` inside `<g transform="translate(d.x, d.y)">`.
   - *Risk*: Isometric boxes are taller (`~70–90px`) than `36×36` icons; if `deptZones` padding (`±52px` X, `±44/+46px` Y) or `toWorldCoords` bounds (`[40..960, 40..560]`) are not accounted for, tall routers/servers may overlap department headers or adjacent devices.
2. **Bidirectional / Dual-Lane Link Offsets vs. Dragging**:
   - *Approach*: Compute perpendicular offset lanes dynamically from `(src.x, src.y) → (dst.x, dst.y)` (like Protocol Explorer's `qe()`) or keep single clickable link lines for editing and render transient directional offset lanes only during packet/OSPF animation.
   - *Risk*: Offset lines change hit-testing geometry if applied to the base editable `<line>`; keeping the base `<line>` centered preserves `selectedLinkId` click targets.
3. **Auto-Camera vs. Manual Pan/Zoom & Designer Mode**:
   - *Approach*: Never override camera during `designer` mode or active dragging. In `learning`/`simulation` mode, an optional auto-focus toggle (using `view` state interpolation or `viewBox`) could frame active OSPF/ICMP hops, yielding immediately on manual pan/zoom/Fit (similar to Designed to Scale's `view` override on top of `cam`).
   - *Risk*: Fighting the user's manual zoom/pan or breaking `getScreenCTM().inverse()` pointer math during `viewBox` transitions if `worldRef` transform is mixed with `viewBox` animation.
4. **Packet Animation & Historical Simulation States**:
   - *Approach*: NetSynapse's `App.tsx` already uses a single coordinated `requestAnimationFrame` clock (`packetProgressRef`). Enhancing the packet SVG (`g.packet` with halo, 3-dot trail, stacked tag, and arrival pulse) and `is-active` lane styling is self-contained inside `TopologyCanvas.tsx` and preserves historical scrubbing/stepping.
   - *Risk*: Multi-hop `packetProgress` (`0..1` across `N` segments) currently allocates equal `t` per segment regardless of pixel length; Protocol Explorer uses constant pixels/ms (`rp(seg) / tp`), which makes speed visually uniform across short LAN hops and long WAN hops.

---

## 13. Performance Considerations

- **SVG DOM Count**: Protocol Explorer renders ~21 `<g class="node">` groups and ~50 `<path class="lane">` elements, keeping DOM size small (~400–600 SVG nodes). NetSynapse's enterprise topology has ~14 devices and ~18 links, well within fast SVG `rAF` budgets.
- **Per-Frame Mutations**: Updating `viewBox` on `<svg>` triggers full SVG viewport re-rasterization on every frame; keeping SVG filters (`feDropShadow` / Gaussian blur) **absent** (both references use gradient polygons instead of SVG `<filter>` blurs!) is why `60fps` `viewBox` animation stays smooth.
- **CSS `lane-flow` vs. JS**: Active link marching-ants animation uses GPU-compositable/CSS `@keyframes` on `stroke-dashoffset` rather than JS `rAF` loops.

---

## 14. REA Evidence Identifiers

- **Protocol Explorer Browser Scenario Capture (`completeness: complete`)**: `ev_6e425d950437e7d7faff5fe02593ba6ca41e815234e3363c78cc20023a6ca01b` (Summary view: `ev_69826fb59ec349fd3145e22fb785b6778d084b4df1bfc50205dd647f833fa478`)
- **Protocol Explorer Exported Web Scripts (`index-CsSDR2OZ.js`, `506,463` bytes)**: `ev_2b0d71e253028cebd7b7473720537a0139fdf4dd19eaa74ef5454905981bc2fa`
- **Protocol Explorer Static JS Analysis**: `ev_cf803084223953e5676407dc3a2c1384296276f6e3dc2aa577c00ee84e544af2` (Summary view: `ev_f63366e0ddb773c270d60dcd0bdc3fcd32a474821b85bd7da71251d8e8b11017`, `93,044` AST nodes, `0` parse failures)
- **Designed to Scale Browser Scenario Capture (`completeness: complete`)**: `ev_c2464d0cc9bfbd9b49a90f90bfab217e515fc6bfc56f201f16de1d50ef32ec18` (Summary view: `ev_54005a0832e0e981794f2ecdff6dcd848a9767bdbc06a68cfba9d9f6528f7241`)
- **Designed to Scale Exported Web Scripts (`index-CYJ8TvT2.js`, `792,070` bytes)**: `ev_d6f39354bd80a34476c0df119bd81739180a4b2dcf545f2481225626dd1b2336`

---

## 15. Screenshots & Motion Evidence

Live interactive observation was performed by the `browser` subagent at `1440×900` against `https://protocol-explorer-alpha.vercel.app/` (host-verified origin):
- **Initial HTTP Sequence View (default load)**: `step_2_shot_1.png`
- **HTTP Network Overview (`viewBox: 59.00 -3.41 850.66 628.44`)**: `step_6_shot_1.png`
- **HTTP Step 1 Zoomed Client (`viewBox: -41.26 265.19 470.00 347.22`) + URL typing**: `step_16_shot_3.png`
- **HTTP Step 3 Mid-Flight `SYN seq=0` Packet + Trail + Green Active Lanes**: `step_57_shot_1.png`
- **Ethernet Step 2 Simultaneous Flooded `ARP REQUEST` Packets (Port 2 + Port 8)**: `step_57_shot_2.png`
- **HTTP Lesson Complete (`PAGE DELIVERED`, rendered wireframe + `REPLAY`)**: `step_25_shot_1.png`
- **Sequence View Mid-Simulation & Completed**: `step_49_shot_2.png`, `step_32_shot_1.png`

---

## 16. Confirmed Findings, Inferences & Unknowns

- **Directly Verified (Bundle + CSS + Live DOM/Browser)**:
  - Pure SVG rendering (`0` `<canvas>`), true 30° isometric projection `bn()` in Protocol Explorer, 2:1 dimetric `j()` in Designed to Scale.
  - Exact device dimensions, face gradients, shadow polygons, grid pattern (`62.354 × 36`), `viewBox` camera math (`lt()`), `requestAnimationFrame` easing curves (`GS`, `Sr`, `_o`, `ap`), packet composition (`C0()`), 3-dot trails (`np = [10, 20, 30]`), `L0()` drop animation, and `jS()` timeline/view-switching state machine.
  - Absence of manual pan/zoom and absence of device hover/click interactions in Protocol Explorer; presence of manual zoom/pan gestures in Designed to Scale.
- **Reasonable Inferences**:
  - Original authoring was likely TypeScript + Vite (evidenced by Vite asset hashing and `__vite__mapDeps` in Designed to Scale) compiled without source maps.
  - Performance smoothness relies on avoiding SVG `<filter>` blur primitives in favor of linear/radial gradient polygons.
- **Unknowns / Inaccessible**:
  - Original unminified TypeScript source files and comments (no `.map` source maps are published on either Vercel origin).
  - Exact frame-by-frame GPU rasterization timings (no Chrome DevTools `.json` CPU/paint trace was recorded; only live DOM/RAF/screenshot observation and static/runtime bundle inspection were performed).
