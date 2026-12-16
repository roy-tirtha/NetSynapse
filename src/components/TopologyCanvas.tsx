import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Video, ZoomIn, ZoomOut } from 'lucide-react';
import {
  Device,
  NetworkLink,
  NetworkTopology,
  PacketTransmissionResult,
  SimulationEvent,
  SpfTreeEdge,
} from '../engine/types';
import { DeviceIcon } from './DeviceIcon';
import { IsometricDevice } from '../visualization/IsometricDevice';
import { PacketOverlay } from '../visualization/PacketOverlay';
import { SequenceDiagram } from '../visualization/SequenceDiagram';
import {
  buildCumulativePath,
  computeOffsetLane,
  getBreadcrumbPoints,
  interpolatePathByProgress,
  Point2D,
} from '../visualization/laneGeometry';
import {
  applyPacketFollowDeadZone,
  BASE_VIEWBOX,
  CameraRect,
  computeFocusViewBox,
  easeBackOut,
  lerpViewBox,
} from '../visualization/cameraController';

export type AppMode = 'learning' | 'designer' | 'simulation';
export type VisualizationMode = 'isometric' | '2d' | 'sequence';

interface TopologyCanvasProps {
  topology: NetworkTopology;
  mode: AppMode;
  theme: 'dark' | 'light';
  selectedDeviceId: string | null;
  selectedLinkId: string | null;
  connectSourceId: string | null;
  isConnectMode: boolean;
  activeFailedLinkIds: Set<string>;
  events?: SimulationEvent[];
  activeEventIndex?: number;
  isPlaying?: boolean;
  playbackSpeed?: number;
  activeEvent: SimulationEvent | null;
  protocolPacketProgress: number;
  activePacket: PacketTransmissionResult | null;
  packetProgress: number;
  spfTreeEdges: SpfTreeEdge[];
  onSelectEvent?: (index: number) => void;
  onSelectDevice: (deviceId: string) => void;
  onSelectLink: (linkId: string) => void;
  onMoveDevice: (deviceId: string, x: number, y: number) => void;
  onConnectDevices: (sourceId: string, targetId: string) => void;
  onCancelConnectOrAdd: () => void;
  onCanvasClickEmpty: (x: number, y: number) => void;
}

export function TopologyCanvas({
  topology,
  mode,
  theme,
  selectedDeviceId,
  selectedLinkId,
  connectSourceId,
  isConnectMode,
  activeFailedLinkIds,
  events = [],
  activeEventIndex = 0,
  isPlaying = false,
  playbackSpeed = 1,
  activeEvent,
  protocolPacketProgress,
  activePacket,
  packetProgress,
  spfTreeEdges,
  onSelectEvent,
  onSelectDevice,
  onSelectLink,
  onMoveDevice,
  onConnectDevices,
  onCancelConnectOrAdd,
  onCanvasClickEmpty,
}: TopologyCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const worldRef = useRef<SVGGElement | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [panState, setPanState] = useState<{
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);
  const [view, setView] = useState({ zoom: 1, panX: 0, panY: 0 });
  const [vizMode, setVizMode] = useState<VisualizationMode>('isometric');
  const [autoCamera, setAutoCamera] = useState(true);
  const [cameraRect, setCameraRect] = useState<CameraRect>(BASE_VIEWBOX);
  const cameraRectRef = useRef<CameraRect>(BASE_VIEWBOX);
  const [entranceOffset, setEntranceOffset] = useState<number>(0);
  const [linkReveal, setLinkReveal] = useState<number>(1);
  const hasPlayedEntranceRef = useRef(false);
  const didPanRef = useRef(false);
  const suppressNextSvgClickRef = useRef(false);

  const prefersReducedMotion = useMemo(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    []
  );

  // Reference-style 650ms back-out entrance drop-in & 520ms link draw-in on initial mount only
  useEffect(() => {
    if (hasPlayedEntranceRef.current) return;
    hasPlayedEntranceRef.current = true;

    if (prefersReducedMotion || vizMode !== 'isometric') {
      setEntranceOffset(0);
      setLinkReveal(1);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const elapsed = now - start;
      const devT = Math.min(1, elapsed / 650);
      const linkT = Math.min(1, Math.max(0, (elapsed - 120) / 520));
      setEntranceOffset(-46 * (1 - easeBackOut(devT)));
      setLinkReveal(1 - (1 - linkT) ** 3);
      if (devT < 1 || linkT < 1) {
        raf = requestAnimationFrame(step);
      } else {
        setEntranceOffset(0);
        setLinkReveal(1);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [prefersReducedMotion]);

  const isSimulationActive =
    isPlaying || activeEventIndex > 0 || (activePacket !== null && packetProgress > 0);

  // Unified SVG viewBox camera interpolation (1100ms cubic in-out, scaled by playbackSpeed)
  useEffect(() => {
    if (!autoCamera || mode === 'designer' || vizMode !== 'isometric') {
      return;
    }
    let targetRect: CameraRect = computeFocusViewBox(topology.devices, 48, 0.08);
    if (isSimulationActive) {
      if (activePacket && packetProgress > 0 && packetProgress <= 1) {
        const routeDevices = activePacket.pathDeviceIds
          .map((id) => topology.devices.find((d) => d.id === id))
          .filter((d): d is Device => Boolean(d));
        if (routeDevices.length > 0) {
          targetRect = computeFocusViewBox(routeDevices, 52, 0.08);
        }
      } else if (activeEvent) {
        const ids = [activeEvent.sourceDeviceId, activeEvent.targetDeviceId].filter(
          (id): id is string => Boolean(id)
        );
        const focusDevs = ids
          .map((id) => topology.devices.find((d) => d.id === id))
          .filter((d): d is Device => Boolean(d));
        if (focusDevs.length > 0) {
          targetRect = computeFocusViewBox(focusDevs, 56, 0.08);
        }
      }
    }

    if (prefersReducedMotion) {
      cameraRectRef.current = targetRect;
      setCameraRect(targetRect);
      return;
    }

    const fromRect = cameraRectRef.current;
    const start = performance.now();
    const dur = 1100 / Math.max(0.25, playbackSpeed);
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const next = lerpViewBox(fromRect, targetRect, t);
      cameraRectRef.current = next;
      setCameraRect(next);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [
    autoCamera,
    mode,
    vizMode,
    isSimulationActive,
    activeEvent?.id,
    activePacket?.delivered,
    playbackSpeed,
    prefersReducedMotion,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancelConnectOrAdd();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancelConnectOrAdd]);

  const deviceMap = new Map(topology.devices.map((d) => [d.id, d]));
  const deptMap = new Map(topology.departments.map((d) => [d.id, d]));

  const spfLinkSet = new Set(spfTreeEdges.map((e) => e.linkId));
  const packetLinkSet = new Set(activePacket?.delivered ? activePacket.pathLinkIds : []);

  // Inverse screen transformation matrix for exact SVG world coordinates
  const toWorldCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    const world = worldRef.current;
    if (!svg || !world) return { x: 500, y: 300 };
    const ctm = world.getScreenCTM();
    if (ctm) {
      const pt = svg.createSVGPoint();
      pt.x = clientX;
      pt.y = clientY;
      const mapped = pt.matrixTransform(ctm.inverse());
      return {
        x: Math.max(40, Math.min(960, Math.round(mapped.x))),
        y: Math.max(40, Math.min(560, Math.round(mapped.y))),
      };
    }
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 1000;
    const y = ((clientY - rect.top) / rect.height) * 600;
    return {
      x: Math.max(40, Math.min(960, Math.round(x))),
      y: Math.max(40, Math.min(560, Math.round(y))),
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingId && mode === 'designer') {
      const pt = toWorldCoords(e.clientX, e.clientY);
      onMoveDevice(draggingId, pt.x, pt.y);
      return;
    }
    if (panState) {
      const dx = e.clientX - panState.startX;
      const dy = e.clientY - panState.startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        didPanRef.current = true;
      }
      const svg = svgRef.current;
      const scale = svg ? 1000 / Math.max(1, svg.getBoundingClientRect().width) : 1;
      setView((v) => ({
        ...v,
        panX: panState.origPanX + dx * scale,
        panY: panState.origPanY + dy * scale,
      }));
    }
  };

  const clearPointerState = () => {
    setDraggingId(null);
    setPanState(null);
  };

  const handleFitToScreen = () => {
    if (topology.devices.length === 0) {
      setView({ zoom: 1, panX: 0, panY: 0 });
      return;
    }
    const xs = topology.devices.map((d) => d.x);
    const ys = topology.devices.map((d) => d.y);
    const minX = Math.min(...xs) - 70;
    const maxX = Math.max(...xs) + 70;
    const minY = Math.min(...ys) - 65;
    const maxY = Math.max(...ys) + 70;
    const boxW = Math.max(200, maxX - minX);
    const boxH = Math.max(150, maxY - minY);
    const zoom = Math.max(0.5, Math.min(1.6, Math.min(1000 / boxW, 600 / boxH)));
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    const panX = 500 - centerX * zoom;
    const panY = 300 - centerY * zoom;
    setView({
      zoom: Number(zoom.toFixed(2)),
      panX: Math.round(panX),
      panY: Math.round(panY),
    });
  };

  // Synchronized distance-based packet interpolation + breadcrumbs along offset lanes
  let animDot: {
    x: number;
    y: number;
    label: string;
    color: string;
    fields: string[];
    breadcrumbs: Point2D[];
    isDropped: boolean;
    scale: number;
    arrivalPulseProgress: number | null;
  } | null = null;
  if (activePacket && packetProgress > 0 && packetProgress <= 1) {
    const routePts: Point2D[] = [];
    for (let i = 0; i < activePacket.pathDeviceIds.length - 1; i++) {
      const dA = deviceMap.get(activePacket.pathDeviceIds[i]);
      const dB = deviceMap.get(activePacket.pathDeviceIds[i + 1]);
      if (dA && dB) {
        const lane = computeOffsetLane(dA.x, dA.y, dB.x, dB.y, vizMode === 'isometric' ? 5.5 : 0);
        if (i === 0) routePts.push({ x: lane.x1, y: lane.y1 });
        routePts.push({ x: lane.x2, y: lane.y2 });
      }
    }
    if (routePts.length >= 2) {
      const cumPath = buildCumulativePath(routePts);
      const pos = interpolatePathByProgress(cumPath, Math.min(0.999, packetProgress));
      if (pos) {
        const isAtEndAndDropped = !activePacket.delivered && packetProgress >= 0.95;
        const breadcrumbs = prefersReducedMotion
          ? []
          : getBreadcrumbPoints(cumPath, pos.distance, [10, 20, 30]);
        const spawnScale =
          !prefersReducedMotion && packetProgress < 0.12
            ? easeBackOut(packetProgress / 0.12)
            : !prefersReducedMotion && packetProgress > 0.92
              ? Math.max(0.2, 1 - (packetProgress - 0.92) / 0.08)
              : 1;
        const arrivalPulseProgress =
          !prefersReducedMotion && activePacket.delivered && packetProgress >= 0.88
            ? (packetProgress - 0.88) / 0.12
            : null;
        animDot = {
          x: pos.x,
          y: pos.y,
          label: isAtEndAndDropped ? 'DROP' : 'ICMP',
          color: isAtEndAndDropped
            ? 'var(--red)'
            : activePacket.delivered
              ? 'var(--green)'
              : 'var(--amber)',
          fields: isAtEndAndDropped
            ? ['Dropped']
            : [`Hop ${pos.segIndex + 1}/${cumPath.segments.length}`],
          breadcrumbs,
          isDropped: isAtEndAndDropped,
          scale: spawnScale,
          arrivalPulseProgress,
        };
      }
    } else if (!activePacket.delivered && activePacket.pathDeviceIds.length === 1) {
      const dDrop = deviceMap.get(activePacket.pathDeviceIds[0]);
      if (dDrop) {
        animDot = {
          x: dDrop.x,
          y: dDrop.y - 24,
          label: 'DROP',
          color: 'var(--red)',
          fields: ['No route'],
          breadcrumbs: [],
          isDropped: true,
          scale: 1,
          arrivalPulseProgress: null,
        };
      }
    }
  } else if (activeEvent && activeEvent.linkId) {
    const dA = deviceMap.get(activeEvent.sourceDeviceId);
    const dB = deviceMap.get(activeEvent.targetDeviceId);
    if (dA && dB) {
      const t = protocolPacketProgress > 0 ? protocolPacketProgress : 0.5;
      const lane = computeOffsetLane(dA.x, dA.y, dB.x, dB.y, vizMode === 'isometric' ? 5.5 : 0);
      const cumPath = buildCumulativePath([
        { x: lane.x1, y: lane.y1 },
        { x: lane.x2, y: lane.y2 },
      ]);
      const pos = interpolatePathByProgress(cumPath, t);
      if (pos) {
        animDot = {
          x: pos.x,
          y: pos.y,
          label: activeEvent.packetType || activeEvent.phase,
          color: activeEvent.phase === 'Failure' ? 'var(--red)' : 'var(--amber)',
          fields: dA.routerId ? [`RID ${dA.routerId}`] : [],
          breadcrumbs: prefersReducedMotion
            ? []
            : getBreadcrumbPoints(cumPath, pos.distance, [10, 20, 30]),
          isDropped: activeEvent.phase === 'Failure',
          scale: 1,
          arrivalPulseProgress: null,
        };
      }
    }
  }

  const shouldFollowPacket =
    autoCamera &&
    mode !== 'designer' &&
    vizMode === 'isometric' &&
    isSimulationActive &&
    activePacket &&
    activePacket.pathDeviceIds.length >= 3 &&
    animDot &&
    !prefersReducedMotion;

  const effectiveViewBox = shouldFollowPacket
    ? applyPacketFollowDeadZone(cameraRect, animDot!.x, animDot!.y, 0.16)
    : vizMode === 'isometric' && autoCamera && mode !== 'designer'
      ? cameraRect
      : BASE_VIEWBOX;

  const deptZones = topology.departments
    .map((dept) => {
      const members = topology.devices.filter((d) => d.departmentId === dept.id && d.type !== 'router');
      if (members.length === 0) return null;
      const xs = members.map((m) => m.x);
      const ys = members.map((m) => m.y);
      const minX = Math.min(...xs) - 52;
      const maxX = Math.max(...xs) + 52;
      const minY = Math.min(...ys) - 44;
      const maxY = Math.max(...ys) + 46;
      return { dept, minX, minY, width: maxX - minX, height: maxY - minY };
    })
    .filter(Boolean) as {
    dept: { id: string; name: string; subnet: string; color: string };
    minX: number;
    minY: number;
    width: number;
    height: number;
  }[];

  const handleLinkClick = (e: React.MouseEvent, link: NetworkLink) => {
    e.stopPropagation();
    onSelectLink(link.id);
  };

  const handleDeviceClick = (e: React.MouseEvent, device: Device) => {
    e.stopPropagation();
    if (mode === 'designer' && isConnectMode) {
      if (!connectSourceId) {
        onSelectDevice(device.id);
      } else {
        onConnectDevices(connectSourceId, device.id);
      }
      return;
    }
    onSelectDevice(device.id);
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <div className="canvas-toolbar" style={{ zIndex: 10 }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <div className="view-switch" role="tablist" aria-label="Visualization mode">
            {(['isometric', '2d', 'sequence'] as VisualizationMode[]).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={vizMode === m}
                className={vizMode === m ? 'is-active' : undefined}
                onClick={() => setVizMode(m)}
              >
                {m === 'isometric' ? 'ISOMETRIC' : m === '2d' ? '2D' : 'SEQUENCE'}
              </button>
            ))}
          </div>
          <span className="pill">
            {mode === 'designer'
              ? isConnectMode
                ? connectSourceId
                  ? `Select target device to link from ${deviceMap.get(connectSourceId)?.name} (Esc to cancel)`
                  : 'Connect Mode: Click source device (Esc to cancel)'
                : 'Designer: Drag nodes or click to edit'
              : theme === 'light'
                ? 'OSPF Area 0.0.0.0 · Light Paper View'
                : 'OSPF Area 0.0.0.0 · Blueprint View'}
          </span>
          {spfTreeEdges.length > 0 && <span className="pill ok">SPT Highlight Active</span>}
        </div>
        <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
          {activeFailedLinkIds.size > 0 && (
            <span className="pill err">
              {activeFailedLinkIds.size} Link{activeFailedLinkIds.size > 1 ? 's' : ''} Down
            </span>
          )}
          {vizMode === 'isometric' && mode !== 'designer' && (
            <button
              className={`icon-btn ${autoCamera ? 'primary' : ''}`}
              style={{ background: autoCamera ? 'var(--active)' : 'var(--panel)', fontSize: 10 }}
              title="Toggle Auto Camera"
              aria-label="Toggle Auto Camera"
              onClick={() => setAutoCamera((v) => !v)}
            >
              <Video size={12} />
              Auto Cam
            </button>
          )}
          <button
            className="icon-btn"
            style={{ background: 'var(--panel)' }}
            title="Zoom out"
            aria-label="Zoom out"
            onClick={() => {
              setAutoCamera(false);
              setView((v) => ({ ...v, zoom: Math.max(0.5, Number((v.zoom - 0.15).toFixed(2))) }));
            }}
          >
            <ZoomOut size={13} />
          </button>
          <button
            className="icon-btn"
            style={{ background: 'var(--panel)', fontSize: 10 }}
            title="Fit to screen"
            aria-label="Fit to screen"
            onClick={() => {
              setAutoCamera(false);
              handleFitToScreen();
            }}
          >
            <Maximize2 size={12} />
            Fit
          </button>
          <button
            className="icon-btn"
            style={{ background: 'var(--panel)' }}
            title="Zoom in"
            aria-label="Zoom in"
            onClick={() => {
              setAutoCamera(false);
              setView((v) => ({ ...v, zoom: Math.min(2.0, Number((v.zoom + 0.15).toFixed(2))) }));
            }}
          >
            <ZoomIn size={13} />
          </button>
        </div>
      </div>

      {vizMode === 'sequence' && (
        <SequenceDiagram
          devices={topology.devices}
          events={events}
          activeEventIndex={activeEventIndex}
          activePacket={activePacket}
          onSelectEvent={onSelectEvent}
        />
      )}

      <svg
        ref={svgRef}
        viewBox={`${effectiveViewBox.x.toFixed(2)} ${effectiveViewBox.y.toFixed(2)} ${effectiveViewBox.w.toFixed(2)} ${effectiveViewBox.h.toFixed(2)}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ width: '100%', height: '100%', display: 'block', userSelect: 'none', touchAction: 'none' }}
        onPointerDown={(e) => {
          if (e.target === svgRef.current || (e.target as Element).getAttribute('data-bg') === '1') {
            setAutoCamera(false);
            didPanRef.current = false;
            setPanState({
              startX: e.clientX,
              startY: e.clientY,
              origPanX: view.panX,
              origPanY: view.panY,
            });
            e.currentTarget.setPointerCapture(e.pointerId);
          }
        }}
        onPointerMove={handlePointerMove}
        onPointerUp={clearPointerState}
        onPointerCancel={clearPointerState}
        onLostPointerCapture={clearPointerState}
        onClick={(e) => {
          if (suppressNextSvgClickRef.current) {
            suppressNextSvgClickRef.current = false;
            return;
          }
          if (didPanRef.current) {
            didPanRef.current = false;
            return;
          }
          const pt = toWorldCoords(e.clientX, e.clientY);
          onCanvasClickEmpty(pt.x, pt.y);
        }}
      >
        <defs>
          <pattern id="blueprintGrid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="var(--grid-stroke)" strokeWidth="1" />
          </pattern>
          <pattern id="iso-grid" width="62.354" height="36" patternUnits="userSpaceOnUse" x="9" y="4">
            <path d="M0,0 L62.354,36 M62.354,0 L0,36" stroke="var(--iso-grid-stroke)" strokeWidth="1" />
          </pattern>
          <radialGradient id="iso-grid-vignette" gradientUnits="userSpaceOnUse" cx="500" cy="300" r="620">
            <stop offset="0" stopColor="var(--bg)" stopOpacity="0" />
            <stop offset="0.65" stopColor="var(--bg)" stopOpacity="0.35" />
            <stop offset="1" stopColor="var(--bg)" stopOpacity="0.95" />
          </radialGradient>
          <linearGradient id="iso-shadow-fade" x1="0" y1="0.25" x2="1" y2="0.75">
            <stop offset="0" stopColor="var(--iso-shadow)" stopOpacity="0.3" />
            <stop offset="1" stopColor="var(--iso-shadow)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="iso-face-top" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--iso-top-a)" />
            <stop offset="1" stopColor="var(--iso-top-b)" />
          </linearGradient>
          <linearGradient id="iso-face-left" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--iso-left-a)" />
            <stop offset="1" stopColor="var(--iso-left-b)" />
          </linearGradient>
          <linearGradient id="iso-face-right" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--iso-right-a)" />
            <stop offset="1" stopColor="var(--iso-right-b)" />
          </linearGradient>
          {['green', 'amber', 'blue'].map((c) => (
            <marker
              key={c}
              id={`lane-head-${c}`}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto-start-reverse"
            >
              <path d="M0,1 L10,5 L0,9 Z" fill={`var(--${c})`} />
            </marker>
          ))}
        </defs>

        <rect
          x="-500"
          y="-500"
          width="2000"
          height="1600"
          fill={vizMode === 'isometric' ? 'url(#iso-grid)' : 'url(#blueprintGrid)'}
          data-bg="1"
        />
        {vizMode === 'isometric' && (
          <rect
            x="-500"
            y="-500"
            width="2000"
            height="1600"
            fill="url(#iso-grid-vignette)"
            style={{ pointerEvents: 'none' }}
          />
        )}

        <g
          ref={worldRef}
          transform={`translate(${view.panX}, ${view.panY}) scale(${view.zoom})`}
        >
          {topology.devices.length === 0 && (
            <text x={500} y={300} textAnchor="middle" fontSize="13" fill="var(--muted)">
              Empty Topology — Select a device in the Topology Palette and click here to place it.
            </text>
          )}

          {deptZones.map(({ dept, minX, minY, width, height }) => (
            <g key={dept.id}>
              <rect
                x={minX}
                y={minY}
                width={width}
                height={height}
                rx={4}
                fill="none"
                stroke={dept.color}
                strokeOpacity={0.38}
                strokeDasharray="5 4"
                strokeWidth={1.2}
              />
              <text
                x={minX + 6}
                y={minY + 13}
                fill={dept.color}
                fontSize="9.5"
                fontWeight="700"
                letterSpacing="0.06em"
              >
                {dept.name.toUpperCase()} · {dept.subnet}
              </text>
            </g>
          ))}

          {(() => {
            // Precompute link label positions and offset overlapping midpoints (e.g. crossing diagonals)
            const placedLabels: { x: number; y: number }[] = [];
            return topology.links.map((link) => {
              const src = deviceMap.get(link.sourceDeviceId);
              const dst = deviceMap.get(link.targetDeviceId);
              if (!src || !dst) return null;

              const isDown = !link.enabled || activeFailedLinkIds.has(link.id);
              const isSelected = selectedLinkId === link.id;
              const isPacketPath = packetLinkSet.has(link.id);
              const isSpfEdge = spfLinkSet.has(link.id);
              const isBackbone = src.type === 'router' && dst.type === 'router';
              const isActiveEventLink = activeEvent?.linkId === link.id;

              let stroke = isBackbone ? 'var(--line)' : 'var(--line-mid)';
              let strokeWidth = isBackbone ? 2.2 : 1.5;
              let dashArray: string | undefined = isBackbone ? undefined : '4 3';

              if (isDown) {
                stroke = 'var(--red)';
                dashArray = '6 4';
                strokeWidth = 2;
              } else if (isPacketPath) {
                stroke = 'var(--green)';
                strokeWidth = 3.2;
                dashArray = undefined;
              } else if (isActiveEventLink) {
                stroke = 'var(--amber)';
                strokeWidth = 3;
              } else if (isSpfEdge) {
                stroke = 'var(--blue)';
                strokeWidth = 2.8;
              }

              const showBadge = isBackbone || isDown || isSelected;
              let tLabel = 0.5;
              if (showBadge) {
                const baseX = (src.x + dst.x) / 2;
                const baseY = (src.y + dst.y) / 2;
                const collides = placedLabels.some(
                  (p) => Math.hypot(p.x - baseX, p.y - baseY) < 44
                );
                if (collides) {
                  tLabel = 0.34;
                }
              }
              const midX = src.x + (dst.x - src.x) * tLabel;
              const midY = src.y + (dst.y - src.y) * tLabel;
              if (showBadge) {
                placedLabels.push({ x: midX, y: midY });
              }

              return (
                <g key={link.id} onClick={(e) => handleLinkClick(e, link)} style={{ cursor: 'pointer' }}>
                  <line x1={src.x} y1={src.y} x2={dst.x} y2={dst.y} stroke="transparent" strokeWidth={14} />
                  {isSelected && (
                    <line
                      x1={src.x}
                      y1={src.y}
                      x2={dst.x}
                      y2={dst.y}
                      stroke="var(--ink-strong)"
                      strokeWidth={strokeWidth + 4}
                      strokeOpacity={0.35}
                    />
                  )}
                  <line
                    x1={src.x}
                    y1={src.y}
                    x2={dst.x}
                    y2={dst.y}
                    pathLength={1}
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    strokeDasharray={linkReveal < 1 ? '1' : dashArray}
                    strokeDashoffset={linkReveal < 1 ? 1 - linkReveal : undefined}
                  />
                  {vizMode === 'isometric' && (isPacketPath || isActiveEventLink) && !isDown && (() => {
                    const lane = computeOffsetLane(src.x, src.y, dst.x, dst.y, 5.5);
                    const colorKey = isPacketPath ? 'green' : 'amber';
                    return (
                      <line
                        x1={lane.x1}
                        y1={lane.y1}
                        x2={lane.x2}
                        y2={lane.y2}
                        stroke={`var(--${colorKey})`}
                        strokeWidth={2.2}
                        strokeDasharray="6 5"
                        className={`lane-active-flow${!isPlaying ? ' is-paused' : ''}`}
                        style={{ animationDuration: `${0.55 / Math.max(0.25, playbackSpeed)}s` }}
                        markerEnd={`url(#lane-head-${colorKey})`}
                      />
                    );
                  })()}
                  {showBadge && (
                    <g transform={`translate(${midX}, ${midY})`}>
                      <rect
                        x={-22}
                        y={-9}
                        width={44}
                        height={18}
                        rx={2}
                        fill="var(--panel)"
                        stroke={isDown ? 'var(--red)' : isSelected ? 'var(--ink-strong)' : 'var(--line-mid)'}
                        strokeWidth={1}
                      />
                      <text
                        x={0}
                        y={3.5}
                        textAnchor="middle"
                        fontSize="9.5"
                        fontWeight="700"
                        fill={isDown ? 'var(--red)' : 'var(--ink)'}
                      >
                        {isDown ? 'DOWN' : `C:${link.cost}`}
                      </text>
                    </g>
                  )}
                </g>
              );
            });
          })()}

          {topology.devices.map((device) => {
            const isSelected = selectedDeviceId === device.id;
            const isConnectSrc = connectSourceId === device.id;
            const isEventNode =
              activeEvent &&
              (activeEvent.sourceDeviceId === device.id || activeEvent.targetDeviceId === device.id);
            const dept = deptMap.get(device.departmentId);
            const primaryIp = device.interfaces.find((i) => i.ip)?.ip || device.routerId || '';

            return (
                <g
                key={device.id}
                transform={`translate(${device.x}, ${device.y + (vizMode === 'isometric' ? entranceOffset : 0)})`}
                style={{ cursor: mode === 'designer' && !isConnectMode ? 'grab' : 'pointer' }}
                onPointerDown={(e) => {
                  if (mode === 'designer' && !isConnectMode) {
                    e.stopPropagation();
                    suppressNextSvgClickRef.current = true;
                    onSelectDevice(device.id);
                    setDraggingId(device.id);
                    svgRef.current?.setPointerCapture(e.pointerId);
                  }
                }}
                onClick={(e) => handleDeviceClick(e, device)}
              >
                {vizMode === 'isometric' ? (
                  <IsometricDevice
                    type={device.type}
                    isSelected={isSelected || isConnectSrc}
                    isActive={Boolean(isEventNode)}
                  />
                ) : (
                  <>
                    {(isSelected || isConnectSrc || isEventNode) && (
                      <circle
                        cx={0}
                        cy={0}
                        r={27}
                        fill="none"
                        stroke={isConnectSrc ? 'var(--green)' : isEventNode ? 'var(--amber)' : 'var(--blue)'}
                        strokeWidth={1.8}
                        strokeDasharray={isConnectSrc ? '4 3' : undefined}
                        className={isEventNode ? 'pulse-ring' : undefined}
                      />
                    )}

                    <circle
                      cx={0}
                      cy={0}
                      r={21}
                      fill="var(--panel)"
                      stroke={isSelected ? 'var(--blue)' : dept?.color || 'var(--line-mid)'}
                      strokeOpacity={isSelected ? 1 : 0.45}
                      strokeWidth={isSelected ? 1.8 : 1}
                    />

                    <g transform="translate(-18, -18)">
                      <DeviceIcon type={device.type} size={36} />
                    </g>
                  </>
                )}

                <text
                  x={0}
                  y={33}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="700"
                  fill="var(--ink-strong)"
                >
                  {device.name}
                </text>
                {primaryIp && (
                  <text x={0} y={44} textAnchor="middle" fontSize="9" fill="var(--muted)">
                    {device.type === 'router' && device.routerId
                      ? `RID ${device.routerId}`
                      : primaryIp}
                  </text>
                )}
              </g>
            );
          })}

          {animDot && (
            <PacketOverlay
              x={animDot.x}
              y={animDot.y}
              color={animDot.color}
              label={animDot.label}
              fields={animDot.fields}
              breadcrumbs={animDot.breadcrumbs}
              isDropped={animDot.isDropped}
              scale={animDot.scale}
              arrivalPulseProgress={animDot.arrivalPulseProgress}
            />
          )}
        </g>
      </svg>

      <div className="canvas-legend">
        <span>
          <span className="legend-dot" style={{ background: 'var(--line)' }} />
          OSPF Backbone
        </span>
        <span>
          <span className="legend-dot" style={{ background: 'var(--blue)' }} />
          SPF Tree
        </span>
        <span>
          <span className="legend-dot" style={{ background: 'var(--green)' }} />
          Active Path
        </span>
        <span>
          <span className="legend-dot" style={{ background: 'var(--red)' }} />
          Link Down
        </span>
      </div>
    </div>
  );
}
