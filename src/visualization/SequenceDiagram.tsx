import { useEffect, useRef } from 'react';
import { Device, PacketTransmissionResult, SimulationEvent } from '../engine/types';

interface SequenceDiagramProps {
  devices: Device[];
  events: SimulationEvent[];
  activeEventIndex: number;
  activePacket: PacketTransmissionResult | null;
  onSelectEvent?: (index: number) => void;
}

const LEFT_PAD = 72;
const COL_WIDTH = 136;
const ROW_HEIGHT = 48;
const TOP_PAD = 28;

function phaseColor(phase: SimulationEvent['phase']): string {
  switch (phase) {
    case 'Discovery':
      return 'var(--blue)';
    case 'DatabaseSync':
      return 'var(--violet)';
    case 'SPF':
    case 'Routing':
      return 'var(--green)';
    case 'Failure':
      return 'var(--red)';
    case 'Recovery':
      return 'var(--amber)';
    default:
      return 'var(--ink)';
  }
}

export function SequenceDiagram({
  devices,
  events,
  activeEventIndex,
  activePacket,
  onSelectEvent,
}: SequenceDiagramProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const headTrackRef = useRef<HTMLDivElement | null>(null);

  // Participating devices: routers + any active packet endpoints
  const participantIds = new Set<string>();
  devices.forEach((d) => {
    if (d.type === 'router') participantIds.add(d.id);
  });
  events.forEach((ev) => {
    if (ev.sourceDeviceId) participantIds.add(ev.sourceDeviceId);
    if (ev.targetDeviceId) participantIds.add(ev.targetDeviceId);
  });
  if (activePacket) {
    activePacket.pathDeviceIds.forEach((id) => participantIds.add(id));
  }

  const participants = devices.filter((d) => participantIds.has(d.id));
  const totalWidth = Math.max(640, LEFT_PAD + participants.length * COL_WIDTH + 32);
  const colX = new Map<string, number>();
  participants.forEach((d, i) => {
    colX.set(d.id, LEFT_PAD + i * COL_WIDTH + COL_WIDTH / 2);
  });

  const visibleEvents = events.slice(0, Math.max(1, activeEventIndex + 1));
  const totalHeight = Math.max(320, TOP_PAD + visibleEvents.length * ROW_HEIGHT + 40);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const targetY = Math.max(0, TOP_PAD + activeEventIndex * ROW_HEIGHT - el.clientHeight / 2);
    el.scrollTo({ top: targetY, behavior: 'smooth' });
  }, [activeEventIndex]);

  const handleScroll = () => {
    if (scrollRef.current && headTrackRef.current) {
      headTrackRef.current.style.transform = `translateX(${-scrollRef.current.scrollLeft}px)`;
    }
  };

  return (
    <div className="sequence-stage" aria-label="Sequence diagram">
      <div className="seq-head">
        <div
          ref={headTrackRef}
          className="seq-head-track"
          style={{ width: totalWidth }}
        >
          {participants.map((d) => (
            <span
              key={d.id}
              className="seq-who"
              style={{ left: colX.get(d.id) ?? 0, maxWidth: COL_WIDTH - 10 }}
            >
              <b>{d.name}</b>
              <i>{d.routerId || d.interfaces[0]?.ip || d.type.toUpperCase()}</i>
            </span>
          ))}
        </div>
      </div>

      <div ref={scrollRef} className="seq-scroll" onScroll={handleScroll}>
        <svg
          width={totalWidth}
          height={totalHeight}
          viewBox={`0 0 ${totalWidth} ${totalHeight}`}
          style={{ display: 'block' }}
        >
          <defs>
            {['blue', 'violet', 'green', 'red', 'amber', 'ink'].map((c) => (
              <marker
                key={c}
                id={`seq-arrow-${c}`}
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M0,1 L10,5 L0,9 Z" fill={`var(--${c === 'ink' ? 'ink' : c})`} />
              </marker>
            ))}
          </defs>

          {/* Vertical dashed lifelines */}
          {participants.map((d) => {
            const x = colX.get(d.id) ?? 0;
            return (
              <line
                key={d.id}
                x1={x}
                y1={0}
                x2={x}
                y2={totalHeight}
                stroke="var(--line-mid)"
                strokeWidth={1.4}
                strokeDasharray="5 5"
              />
            );
          })}

          {/* Time-ordered protocol event rows */}
          {visibleEvents.map((ev, idx) => {
            const y = TOP_PAD + idx * ROW_HEIGHT + 16;
            const x1 = colX.get(ev.sourceDeviceId);
            const x2 = ev.targetDeviceId ? colX.get(ev.targetDeviceId) : undefined;
            const isCurrent = idx === activeEventIndex;
            const color = phaseColor(ev.phase);
            const colorKey =
              ev.phase === 'Discovery'
                ? 'blue'
                : ev.phase === 'DatabaseSync'
                  ? 'violet'
                  : ev.phase === 'SPF' || ev.phase === 'Routing'
                    ? 'green'
                    : ev.phase === 'Failure'
                      ? 'red'
                      : ev.phase === 'Recovery'
                        ? 'amber'
                        : 'ink';

            return (
              <g
                key={ev.id}
                onClick={() => onSelectEvent?.(idx)}
                style={{ cursor: onSelectEvent ? 'pointer' : 'default' }}
              >
                <line
                  x1={12}
                  y1={y - 18}
                  x2={totalWidth - 12}
                  y2={y - 18}
                  stroke={isCurrent ? 'var(--line)' : 'var(--line-soft)'}
                  strokeWidth={isCurrent ? 1.2 : 0.8}
                />
                <text
                  x={14}
                  y={y - 4}
                  fontSize={9.5}
                  fontWeight={700}
                  fill={isCurrent ? 'var(--active)' : 'var(--muted)'}
                >
                  #{idx + 1} · {ev.phase}
                </text>

                {x1 !== undefined && x2 !== undefined && x1 !== x2 ? (
                  <g>
                    <line
                      x1={x1}
                      y1={y}
                      x2={x2}
                      y2={y + 10}
                      pathLength={1}
                      stroke={color}
                      strokeWidth={isCurrent ? 2.5 : 1.7}
                      strokeDasharray={isCurrent ? '1' : undefined}
                      strokeDashoffset={isCurrent ? 0 : undefined}
                      style={{
                        transition: 'stroke-dashoffset 0.55s cubic-bezier(0.16, 1, 0.3, 1)',
                      }}
                      markerEnd={`url(#seq-arrow-${colorKey})`}
                    />
                    <rect
                      x={(x1 + x2) / 2 - 58}
                      y={y - 12}
                      width={116}
                      height={16}
                      rx={2}
                      fill={isCurrent ? color : 'var(--panel)'}
                      stroke={color}
                      strokeWidth={1}
                    />
                    <text
                      x={(x1 + x2) / 2}
                      y={y - 4}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={9.5}
                      fontWeight={800}
                      fill={isCurrent ? '#ffffff' : color}
                    >
                      {ev.packetType || ev.title.slice(0, 18)}
                    </text>
                  </g>
                ) : (
                  x1 !== undefined && (
                    <g>
                      <circle cx={x1} cy={y + 2} r={4} fill={color} />
                      <rect
                        x={x1 + 10}
                        y={y - 8}
                        width={160}
                        height={18}
                        rx={2}
                        fill="var(--panel)"
                        stroke={color}
                        strokeWidth={1}
                      />
                      <text
                        x={x1 + 18}
                        y={y + 1}
                        dominantBaseline="central"
                        fontSize={9.5}
                        fontWeight={700}
                        fill="var(--ink-strong)"
                      >
                        {ev.title.slice(0, 24)}
                      </text>
                    </g>
                  )
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
