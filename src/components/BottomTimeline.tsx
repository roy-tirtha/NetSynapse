import { useState } from 'react';
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw, SkipBack, StepForward } from 'lucide-react';
import { NetworkTopology, SimulationEvent } from '../engine/types';

interface BottomTimelineProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  events: SimulationEvent[];
  activeEventIndex: number;
  isPlaying: boolean;
  playbackSpeed: number;
  topology: NetworkTopology;
  onTogglePlay: () => void;
  onStepForward: () => void;
  onStepBack: () => void;
  onReset: () => void;
  onChangeSpeed: (speed: number) => void;
  onSelectEventIndex: (idx: number) => void;
}

export function BottomTimeline({
  collapsed,
  onToggleCollapse,
  events,
  activeEventIndex,
  isPlaying,
  playbackSpeed,
  topology,
  onTogglePlay,
  onStepForward,
  onStepBack,
  onReset,
  onChangeSpeed,
  onSelectEventIndex,
}: BottomTimelineProps) {
  const [filter, setFilter] = useState<'all' | 'ospf' | 'data'>('all');
  const deviceMap = new Map(topology.devices.map((d) => [d.id, d]));

  const filteredEvents = events
    .map((ev, idx) => ({ ev, idx }))
    .filter(({ ev }) => {
      if (filter === 'ospf') {
        return (
          ev.phase === 'Discovery' ||
          ev.phase === 'Adjacency' ||
          ev.phase === 'DatabaseSync' ||
          ev.phase === 'SPF' ||
          ev.phase === 'Routing'
        );
      }
      if (filter === 'data') {
        return ev.phase === 'Data' || ev.phase === 'Failure' || ev.phase === 'Recovery';
      }
      return true;
    });

  return (
    <section className="panel panel-bottom">
      <div className="panel-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span className="panel-title">Timeline & Flow</span>
          <div style={{ display: 'flex', gap: 4 }}>
            {(['all', 'ospf', 'data'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                style={{
                  padding: '2px 7px',
                  fontSize: 10,
                  textTransform: 'uppercase',
                  background: filter === f ? 'var(--active)' : 'transparent',
                  color: filter === f ? 'var(--active-ink)' : 'var(--muted)',
                  borderColor: filter === f ? 'var(--active)' : 'var(--line-mid)',
                }}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="timeline-controls">
          <select
            value={playbackSpeed}
            onChange={(e) => onChangeSpeed(Number(e.target.value))}
            aria-label="Playback speed"
            style={{ width: 60, padding: '3px 4px', fontSize: 11 }}
          >
            <option value={0.5}>0.5×</option>
            <option value={1}>1×</option>
            <option value={2}>2×</option>
          </select>
          <button className="icon-btn" onClick={onStepBack} title="Previous step" aria-label="Previous step">
            <SkipBack size={13} />
          </button>
          <button className="primary" onClick={onTogglePlay} style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            {isPlaying ? <Pause size={13} /> : <Play size={13} />}
            {isPlaying ? 'PAUSE' : 'PLAY'}
          </button>
          <button onClick={onStepForward} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <StepForward size={13} />
            STEP
          </button>
          <button onClick={onReset} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <RotateCcw size={13} />
            RESET
          </button>
          <button className="icon-btn" onClick={onToggleCollapse} title={collapsed ? 'Expand timeline' : 'Collapse timeline'} aria-label="Toggle timeline">
            {collapsed ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="panel-body" style={{ padding: 0 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 50 }}>No.</th>
                <th style={{ width: 72 }}>Time</th>
                <th style={{ width: 100 }}>Phase</th>
                <th style={{ width: 85 }}>Packet</th>
                <th style={{ width: 165 }}>Source → Target</th>
                <th>Protocol Event Info</th>
              </tr>
            </thead>
            <tbody>
              {filteredEvents.map(({ ev, idx }) => {
                const src = deviceMap.get(ev.sourceDeviceId)?.name || ev.sourceDeviceId;
                const dst = deviceMap.get(ev.targetDeviceId)?.name || ev.targetDeviceId;
                const isSelected = idx === activeEventIndex;
                return (
                  <tr
                    key={ev.id}
                    className={`clickable ${isSelected ? 'selected' : ''}`}
                    onClick={() => onSelectEventIndex(idx)}
                  >
                    <td>{ev.step}</td>
                    <td>{(ev.timestampMs / 1000).toFixed(3)}s</td>
                    <td>
                      <span
                        className={`pill ${
                          ev.phase === 'Failure'
                            ? 'err'
                            : ev.phase === 'Data' || ev.phase === 'Recovery'
                              ? 'ok'
                              : 'warn'
                        }`}
                      >
                        {ev.phase}
                      </span>
                    </td>
                    <td><strong>{ev.packetType || 'STATE'}</strong></td>
                    <td>{src === dst ? src : `${src} → ${dst}`}</td>
                    <td style={{ color: 'var(--ink-strong)' }}>{ev.detail}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
