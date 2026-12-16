# NetSynapse — Reference Analysis & Design System Extraction

## 1. Reference Sources Inspected
1. **`https://protocol-explorer-alpha.vercel.app/`** (`Protocol Explorer · Learn how the internet works`, by `@DilumSanjaya`)
   - Inspected via browser automation at `576x820` and `1440x900`, plus REA `capture_browser_scenario` (`ev_dc80c541...`).
2. **`https://designed-to-scale.vercel.app/`** (`How a Request Travels · System Design`, by `@DilumSanjaya`)
   - Inspected via browser automation at `1440x900` (Learn & Blueprints views), plus REA `capture_browser_scenario` (`ev_29a2520d...`).

## 2. Extracted Design Tokens

### Typography
- **Font Family**: `'Noto Sans Mono', 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace`
- **Scale**:
  - Brand `h1`: `22–27px`, weight `800`, tracking `0.06–0.085em`
  - Panel titles: `13–19px`, weight `700`, uppercase tracking `0.06em`
  - Body / UI controls / tables: `11.5–13.5px`, line-height `1.4`
  - Badges / micro-labels: `10–11px`, uppercase

### Color Palette (Blueprint Dark Default & Paper Light Toggle)
- **Dark Blueprint (from Protocol Explorer)**:
  - `--bg`: `#0b1020`, `--panel`: `#0f1628`, `--surface`: `#131c33`
  - `--line`: `#3c649f`, `--line-mid`: `#1d304e`, `--line-soft`: `#1a283e`
  - `--ink`: `#afc4f2`, `--ink-strong`: `#e2ecff`, `--muted`: `#8495b2`
  - `--active`: `#1f5fe0`, `--blue`: `#0a78f5`, `--green`: `#00ef98`, `--amber`: `#f8b900`, `--red`: `#ef4444`
- **Light Paper (from Designed to Scale)**:
  - `--bg`: `#f4ebe0`, `--panel`: `#f9f2e8`, `--surface`: `#f8f0e6`
  - `--line`: `#c6bbac`, `--line-mid`: `#ddd3c5`, `--line-soft`: `#e6ddd0`
  - `--ink`: `#1d1b18`, `--muted`: `#6b645c`, `--green-pill`: `#cfe3b2`, `--rust`: `#d0683a`

### Geometry & Layout
- Sharp technical blueprint corners (`2px`–`4px` on panels/inputs, `50%` on status dots/nodes).
- 4-panel desktop workspace: Top Header (`56px`), Left Sidebar (`290px`), Center SVG Blueprint Canvas (flex), Right Inspector (`320px`), Bottom Event/Packet Flow Table (`200px`).

## 3. Feature Mapping to NetSynapse
| Reference Feature | NetSynapse Equivalent |
|---|---|
| Protocol Explorer 4-panel blueprint layout | NetSynapse main workspace (Header + Left Mode Sidebar + SVG Topology Canvas + Right Protocol/Device Inspector + Bottom Event/Packet Flow) |
| Protocol list & sub-steps | Mode A: 9-chapter Guided Learning (Enterprise Mission → Failure & Recovery) |
| Interactive isometric/blueprint SVG diagram | Live SVG Enterprise Topology Canvas with custom Router/Switch/PC/Server symbols, department subnet zones, link costs, and animated OSPF/ICMP packets |
| Simulation playback (`1×`, `Prev`, `PLAY`, `STEP`, `RESET`) | OSPF & Packet Simulation controls with speed selector, step-by-step SPF/protocol stepping, and live timeline |
| Designed to Scale top mode tabs (`Learn`, `Practice`, `Blueprints`) | Top Mode Switcher: `Guided Learning` · `Network Designer` · `Live Simulation` |
| Protocol Overview / Step Details right panel | Contextual Inspector: Device/Link Editor, OSPF Neighbors, LSDB (Router-LSAs), Step-by-Step Dijkstra SPF Tree, Routing Table |

## 4. REA Evidence & Limitations
- REA `capture_browser_scenario` verified both origins (`ev_dc80c541...` and `ev_29a2520d...`) in Chromium `158.0.8127.108` with `completeness: complete`.
- Sandboxed browser runner did not support `page.evaluate`; exact CSS tokens were extracted from the compiled stylesheets (`/assets/index-CZLM215n.css` and `/assets/index-0cmmf6ek.css`) alongside live `boundingBox()` measurements and screenshots.
- Neither site exposes a public license or source link in its UI; NetSynapse implements an original codebase and original SVG/simulation components inspired by their visual and interactive principles.
