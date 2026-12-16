import React from 'react';
import { Point2D } from './laneGeometry';

export interface PacketOverlayProps {
  x: number;
  y: number;
  color: string;
  label: string;
  fields?: string[];
  breadcrumbs?: Point2D[];
  isDropped?: boolean;
  scale?: number;
  opacity?: number;
  arrivalPulseProgress?: number | null;
}

const BREADCRUMB_RADII = [3.6, 2.6, 1.6];
const BREADCRUMB_OPACITIES = [0.45, 0.33, 0.21];

export const PacketOverlay = React.memo(function PacketOverlay({
  x,
  y,
  color,
  label,
  fields = [],
  breadcrumbs = [],
  isDropped = false,
  scale = 1,
  opacity = 1,
  arrivalPulseProgress = null,
}: PacketOverlayProps) {
  const lineH = 15;
  const bodyH = fields.length > 0 ? fields.length * lineH + 9 : 0;
  const maxTextLen = Math.max(
    label.length * 7.2,
    ...fields.map((f) => f.length * 6.0)
  );
  const boxW = Math.max(64, maxTextLen + 18);

  return (
    <g style={{ pointerEvents: 'none', opacity }}>
      {/* 3-dot breadcrumb trail along actual route */}
      {breadcrumbs.map((pt, idx) => (
        <circle
          key={idx}
          cx={pt.x}
          cy={pt.y}
          r={BREADCRUMB_RADII[idx] ?? 1.6}
          fill={color}
          opacity={BREADCRUMB_OPACITIES[idx] ?? 0.2}
        />
      ))}

      {/* Arrival pulse ring */}
      {arrivalPulseProgress !== null && arrivalPulseProgress > 0 && arrivalPulseProgress < 1 && (
        <circle
          cx={x}
          cy={y}
          r={14 + arrivalPulseProgress * 38}
          fill="none"
          stroke={color}
          strokeWidth={2}
          opacity={0.6 * (1 - arrivalPulseProgress)}
        />
      )}

      {/* Packet core + halo + stacked tag */}
      <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale.toFixed(3)})`}>
        <circle r={13} fill={color} opacity={0.18} />
        <circle r={6} fill={color} stroke="var(--panel)" strokeWidth={2} />

        {isDropped && (
          <path
            d="M-7,-7 L7,7 M7,-7 L-7,7"
            stroke="var(--red)"
            strokeWidth={2.8}
            strokeLinecap="round"
          />
        )}

        <g transform="translate(0, -16)">
          {bodyH > 0 && (
            <rect
              x={-boxW / 2}
              y={-bodyH - 4}
              width={boxW}
              height={bodyH + 4}
              rx={3}
              fill="var(--panel)"
              stroke={color}
              strokeWidth={1.4}
            />
          )}
          <rect
            x={-boxW / 2}
            y={-bodyH - 22}
            width={boxW}
            height={22}
            rx={3}
            fill={color}
          />
          <text
            x={0}
            y={-bodyH - 11}
            textAnchor="middle"
            dominantBaseline="central"
            fill="#ffffff"
            fontSize={10.5}
            fontWeight={800}
            letterSpacing="0.06em"
          >
            {label}
          </text>
          {fields.map((field, idx) => (
            <text
              key={idx}
              x={-boxW / 2 + 8}
              y={-bodyH + 6 + idx * lineH}
              dominantBaseline="hanging"
              fill="var(--ink-strong)"
              fontSize={9.5}
              fontWeight={600}
            >
              {field}
            </text>
          ))}
        </g>
      </g>
    </g>
  );
});
