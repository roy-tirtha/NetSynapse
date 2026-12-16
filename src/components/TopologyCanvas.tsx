import React, { useRef, useState } from 'react';
import {
  Device,
  NetworkLink,
  NetworkTopology,
  PacketTransmissionResult,
  SimulationEvent,
  SpfTreeEdge,
} from '../engine/types';
import { DeviceIcon } from './DeviceIcon';

export type AppMode = 'learning' | 'designer' | 'simulation';

interface TopologyCanvasProps {
  topology: NetworkTopology;
  mode: AppMode;
  selectedDeviceId: string | null;
  selectedLinkId: string | null;
  connectSourceId: string | null;
  isConnectMode: boolean;
  failedLinkIds: Set<string>;
  activeEvent: SimulationEvent | null;
  protocolPacketProgress: number;
  activePacket: PacketTransmissionResult | null;
  packetProgress: number;
  spfTreeEdges: SpfTreeEdge[];
  onSelectDevice: (deviceId: string) => void;
  onSelectLink: (linkId: string) => void;
  onMoveDevice: (deviceId: string, x: number, y: number) => void;
  onConnectDevices: (sourceId: string, targetId: string) => void;
  onCanvasClickEmpty: (x: number, y: number) => void;
}

export function TopologyCanvas({
  topology,
  mode,
  selectedDeviceId,
  selectedLinkId,
  connectSourceId,
  isConnectMode,
  failedLinkIds,
  activeEvent,
  protocolPacketProgress,
  activePacket,
  packetProgress,
  spfTreeEdges,
  onSelectDevice,
  onSelectLink,
  onMoveDevice,
  onConnectDevices,
  onCanvasClickEmpty,
}: TopologyCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const deviceMap = new Map(topology.devices.map((d) => [d.id, d]));
  const deptMap = new Map(topology.departments.map((d) => [d.id, d]));

  const spfLinkSet = new Set(spfTreeEdges.map((e) => e.linkId));
  const packetLinkSet = new Set(activePacket?.delivered ? activePacket.pathLinkIds : []);

  const toSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 500, y: 300 };
    const rect = svg.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 1000;
    const y = ((clientY - rect.top) / rect.height) * 600;
    return {
      x: Math.max(40, Math.min(960, Math.round(x))),
      y: Math.max(40, Math.min(560, Math.round(y))),
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingId || mode !== 'designer') return;
    const pt = toSvgCoords(e.clientX, e.clientY);
    onMoveDevice(draggingId, pt.x, pt.y);
  };

  const handlePointerUp = () => {
    if (draggingId) setDraggingId(null);
  };

  // Synchronized animated dot: data packet or OSPF control packet
  let animDot: { x: number; y: number; label: string; color: string } | null = null;
  if (activePacket && packetProgress > 0 && packetProgress <= 1) {
    if (activePacket.pathDeviceIds.length >= 2) {
      const totalSegs = activePacket.pathDeviceIds.length - 1;
      const scaled = Math.min(0.999, packetProgress) * totalSegs;
      const segIdx = Math.min(totalSegs - 1, Math.floor(scaled));
      const t = scaled - segIdx;
      const dA = deviceMap.get(activePacket.pathDeviceIds[segIdx]);
      const dB = deviceMap.get(activePacket.pathDeviceIds[segIdx + 1]);
      if (dA && dB) {
        const isAtEndAndDropped = !activePacket.delivered && packetProgress >= 0.95;
        animDot = {
          x: dA.x + (dB.x - dA.x) * t,
          y: dA.y + (dB.y - dA.y) * t,
          label: isAtEndAndDropped ? 'DROP' : 'ICMP',
          color: isAtEndAndDropped ? 'var(--red)' : activePacket.delivered ? 'var(--green)' : 'var(--amber)',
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
        };
      }
    }
  } else if (activeEvent && activeEvent.linkId) {
    const dA = deviceMap.get(activeEvent.sourceDeviceId);
    const dB = deviceMap.get(activeEvent.targetDeviceId);
    if (dA && dB) {
      const t = protocolPacketProgress > 0 ? protocolPacketProgress : 0.5;
      animDot = {
        x: dA.x + (dB.x - dA.x) * t,
        y: dA.y + (dB.y - dA.y) * t,
        label: activeEvent.packetType || activeEvent.phase,
        color: activeEvent.phase === 'Failure' ? 'var(--red)' : 'var(--amber)',
      };
    }
  }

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
      } else if (connectSourceId !== device.id) {
        onConnectDevices(connectSourceId, device.id);
      }
      return;
    }
    onSelectDevice(device.id);
  };

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <div className="canvas-toolbar">
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span className="pill">
            {mode === 'designer'
              ? isConnectMode
                ? connectSourceId
                  ? `Select target device to link from ${deviceMap.get(connectSourceId)?.name}`
                  : 'Connect Mode: Click source device'
                : 'Designer: Drag nodes or click to edit'
              : 'OSPF Area 0.0.0.0 · Blueprint View'}
          </span>
          {spfTreeEdges.length > 0 && <span className="pill ok">SPT Highlight Active</span>}
        </div>
        {failedLinkIds.size > 0 && (
          <span className="pill err">
            {failedLinkIds.size} Link{failedLinkIds.size > 1 ? 's' : ''} Down
          </span>
        )}
      </div>

      <svg
        ref={svgRef}
        viewBox="0 0 1000 600"
        preserveAspectRatio="xMidYMid meet"
        style={{ width: '100%', height: '100%', display: 'block', userSelect: 'none' }}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onClick={(e) => {
          const pt = toSvgCoords(e.clientX, e.clientY);
          onCanvasClickEmpty(pt.x, pt.y);
        }}
      >
        <defs>
          <pattern id="blueprintGrid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="var(--grid-stroke)" strokeWidth="1" />
          </pattern>
        </defs>

        <rect width="1000" height="600" fill="url(#blueprintGrid)" />

        {topology.devices.length === 0 && (
          <text
            x={500}
            y={300}
            textAnchor="middle"
            fontSize="13"
            fill="var(--muted)"
          >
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

        {topology.links.map((link) => {
          const src = deviceMap.get(link.sourceDeviceId);
          const dst = deviceMap.get(link.targetDeviceId);
          if (!src || !dst) return null;

          const isDown = !link.enabled || failedLinkIds.has(link.id);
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

          const midX = (src.x + dst.x) / 2;
          const midY = (src.y + dst.y) / 2;

          return (
            <g
              key={link.id}
              onClick={(e) => handleLinkClick(e, link)}
              style={{ cursor: 'pointer' }}
            >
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
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={dashArray}
              />
              {(isBackbone || isDown || isSelected) && (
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
        })}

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
              transform={`translate(${device.x}, ${device.y})`}
              style={{ cursor: mode === 'designer' && !isConnectMode ? 'grab' : 'pointer' }}
              onPointerDown={(e) => {
                if (mode === 'designer' && !isConnectMode) {
                  e.stopPropagation();
                  setDraggingId(device.id);
                }
              }}
              onClick={(e) => handleDeviceClick(e, device)}
            >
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
          <g transform={`translate(${animDot.x}, ${animDot.y})`} style={{ pointerEvents: 'none' }}>
            <circle cx={0} cy={0} r={10} fill={animDot.color} fillOpacity={0.28} />
            <circle cx={0} cy={0} r={5.5} fill={animDot.color} stroke="var(--bg)" strokeWidth={1.5} />
            <rect
              x={8}
              y={-14}
              width={46}
              height={16}
              rx={2}
              fill="var(--panel)"
              stroke={animDot.color}
              strokeWidth={1}
            />
            <text x={31} y={-3} textAnchor="middle" fontSize="9" fontWeight="700" fill={animDot.color}>
              {animDot.label}
            </text>
          </g>
        )}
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
