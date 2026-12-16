import { useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Cpu,
  HardDrive,
  Link2,
  Monitor,
  Network,
  Play,
  Plus,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { LEARNING_CHAPTERS, LearningChapter } from '../data/learningChapters';
import {
  DeviceType,
  NetworkTopology,
  PacketTransmissionResult,
  ValidationIssue,
} from '../engine/types';
import { AppMode } from './TopologyCanvas';

interface LeftSidebarProps {
  mode: AppMode;
  collapsed: boolean;
  onToggleCollapse: () => void;
  topology: NetworkTopology;
  isEnterpriseTemplate: boolean;
  validationIssues: ValidationIssue[];
  // Mode A: Learning
  activeChapterIndex: number;
  onSelectChapter: (index: number) => void;
  onRunChapterAction: (chapter: LearningChapter) => void;
  // Mode B: Designer
  pendingAddType: DeviceType | null;
  onSetPendingAddType: (type: DeviceType | null) => void;
  isConnectMode: boolean;
  onToggleConnectMode: () => void;
  onAddDepartment: (name: string, subnet: string) => void;
  onLoadEmptyTopology: () => void;
  // Mode C: Simulation
  packetSrcId: string;
  packetDstId: string;
  onChangePacketSrc: (id: string) => void;
  onChangePacketDst: (id: string) => void;
  onTransmitPacket: () => void;
  lastPacketResult: PacketTransmissionResult | null;
  failedLinkIds: Set<string>;
  onToggleLinkFailure: (linkId: string) => void;
  spfRootRouterId: string;
  onChangeSpfRootRouter: (routerId: string) => void;
}

export function LeftSidebar({
  mode,
  collapsed,
  onToggleCollapse,
  topology,
  isEnterpriseTemplate,
  validationIssues,
  activeChapterIndex,
  onSelectChapter,
  onRunChapterAction,
  pendingAddType,
  onSetPendingAddType,
  isConnectMode,
  onToggleConnectMode,
  onAddDepartment,
  onLoadEmptyTopology,
  packetSrcId,
  packetDstId,
  onChangePacketSrc,
  onChangePacketDst,
  onTransmitPacket,
  lastPacketResult,
  failedLinkIds,
  onToggleLinkFailure,
  spfRootRouterId,
  onChangeSpfRootRouter,
}: LeftSidebarProps) {
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptSubnet, setNewDeptSubnet] = useState('10.10.5.0/24');

  if (collapsed) {
    return (
      <aside className="panel panel-left">
        <div className="panel-header" style={{ justifyContent: 'center', padding: '8px 4px' }}>
          <button
            className="icon-btn"
            onClick={onToggleCollapse}
            title="Expand sidebar"
            aria-label="Expand left sidebar"
          >
            <ChevronRight size={15} />
          </button>
        </div>
        <div className="collapsed-rail" onClick={onToggleCollapse}>
          {mode === 'learning' ? 'Chapters' : mode === 'designer' ? 'Designer' : 'Controls'}
        </div>
      </aside>
    );
  }

  const activeChapter = LEARNING_CHAPTERS[activeChapterIndex] || LEARNING_CHAPTERS[0];
  const routers = topology.devices.filter((d) => d.type === 'router');
  const endpoints = topology.devices.filter(
    (d) => d.type === 'pc' || d.type === 'server' || d.type === 'router'
  );
  const routerLinks = topology.links.filter((l) => {
    const s = topology.devices.find((d) => d.id === l.sourceDeviceId);
    const t = topology.devices.find((d) => d.id === l.targetDeviceId);
    return s?.type === 'router' && t?.type === 'router';
  });
  const blockingErrors = validationIssues.filter((i) => i.blocking);
  const canTransmit = endpoints.length >= 2 && Boolean(packetSrcId) && Boolean(packetDstId);

  return (
    <aside className="panel panel-left">
      <div className="panel-header">
        <span className="panel-title">
          {mode === 'learning'
            ? 'Guided Curriculum'
            : mode === 'designer'
              ? 'Topology Palette'
              : 'Simulation Lab'}
        </span>
        <button
          className="icon-btn"
          onClick={onToggleCollapse}
          title="Collapse sidebar"
          aria-label="Collapse left sidebar"
        >
          <ChevronLeft size={15} />
        </button>
      </div>

      <div className="panel-body">
        {mode === 'learning' && (
          <>
            <div className="section-label">OSPF Chapters (1–9)</div>
            <div className="chapter-list">
              {LEARNING_CHAPTERS.map((ch, idx) => (
                <button
                  key={ch.id}
                  className={`chapter-item ${idx === activeChapterIndex ? 'active' : ''}`}
                  onClick={() => onSelectChapter(idx)}
                >
                  <span className="chapter-num">{ch.number}</span>
                  <span className="chapter-meta">
                    <strong>{ch.title}</strong>
                    <span>{ch.subtitle}</span>
                  </span>
                </button>
              ))}
            </div>

            <div className="section-label" style={{ marginTop: 14 }}>
              Active Chapter Action
            </div>
            <div
              style={{
                padding: 10,
                border: '1px solid var(--line-mid)',
                background: 'var(--surface)',
                borderRadius: 'var(--radius)',
              }}
            >
              <div style={{ fontWeight: 700, color: 'var(--ink-strong)', marginBottom: 4 }}>
                {activeChapter.number}. {activeChapter.title}
              </div>
              <p style={{ margin: '0 0 8px', fontSize: 11.5, color: 'var(--ink)' }}>
                {activeChapter.summary}
              </p>
              {!isEnterpriseTemplate && activeChapter.actionKind !== 'reset-enterprise' && (
                <div
                  style={{
                    marginBottom: 8,
                    padding: '5px 7px',
                    border: '1px solid var(--amber)',
                    background: 'var(--amber-soft)',
                    fontSize: 10.5,
                  }}
                >
                  Custom topology active. This action adapts to your active devices where possible, or use Chapter 1 to load the Enterprise scenario.
                </div>
              )}
              <button
                className="primary"
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
                onClick={() => onRunChapterAction(activeChapter)}
              >
                <Play size={13} />
                {activeChapter.actionLabel}
              </button>
            </div>
          </>
        )}

        {mode === 'designer' && (
          <>
            <div className="section-label">Add Devices (Click Palette, Then Canvas)</div>
            <div className="palette-grid">
              {(
                [
                  { type: 'router', label: 'Router', Icon: Cpu },
                  { type: 'switch', label: 'Switch', Icon: Network },
                  { type: 'pc', label: 'PC Host', Icon: Monitor },
                  { type: 'server', label: 'Server', Icon: HardDrive },
                ] as const
              ).map(({ type, label, Icon }) => (
                <button
                  key={type}
                  className={`palette-btn ${pendingAddType === type ? 'active' : ''}`}
                  onClick={() => onSetPendingAddType(pendingAddType === type ? null : type)}
                >
                  <Icon size={16} />
                  <span>{pendingAddType === type ? `Place ${label}` : label}</span>
                </button>
              ))}
            </div>

            <div className="section-label">Link Tool</div>
            <button
              className={isConnectMode ? 'primary' : ''}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
              onClick={onToggleConnectMode}
            >
              <Link2 size={14} />
              {isConnectMode ? 'Connecting Devices (Click to Cancel)' : 'Connect Two Devices'}
            </button>

            <div className="section-label">
              Dept. Tags (Metadata · {topology.departments.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 8 }}>
              {topology.departments.map((d) => (
                <div
                  key={d.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '4px 8px',
                    background: 'var(--surface)',
                    border: '1px solid var(--line-soft)',
                    fontSize: 11,
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className="legend-dot" style={{ background: d.color, marginRight: 0 }} />
                    {d.name}
                  </span>
                  <span style={{ color: 'var(--muted)' }}>{d.subnet}</span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 4, marginBottom: 6 }}>
              <input
                value={newDeptName}
                onChange={(e) => setNewDeptName(e.target.value)}
                placeholder="Dept name"
                aria-label="New department name"
              />
              <input
                value={newDeptSubnet}
                onChange={(e) => setNewDeptSubnet(e.target.value)}
                placeholder="10.10.5.0/24"
                aria-label="New department subnet"
                style={{ width: 115 }}
              />
              <button
                className="icon-btn"
                title="Add Department"
                aria-label="Add Department"
                onClick={() => {
                  if (newDeptName.trim()) {
                    onAddDepartment(newDeptName.trim(), newDeptSubnet.trim() || '10.10.5.0/24');
                    setNewDeptName('');
                    setNewDeptSubnet(`10.10.${topology.departments.length + 5}.0/24`);
                  }
                }}
              >
                <Plus size={14} />
              </button>
            </div>

            <div className="section-label">Topology Actions</div>
            <button style={{ width: '100%' }} onClick={onLoadEmptyTopology}>
              Start Blank Topology
            </button>

            <div className="section-label">Validation ({validationIssues.length})</div>
            {validationIssues.length === 0 ? (
              <div className="pill ok" style={{ width: '100%', justifyContent: 'center' }}>
                Topology Valid · Ready for OSPF
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {validationIssues.map((iss, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '6px 8px',
                      border: `1px solid ${iss.severity === 'error' ? 'var(--red)' : 'var(--amber)'}`,
                      background:
                        iss.severity === 'error' ? 'var(--red-soft)' : 'var(--amber-soft)',
                      fontSize: 11,
                      display: 'flex',
                      gap: 6,
                    }}
                  >
                    <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 2 }} />
                    <span>{iss.message}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {mode === 'simulation' && (
          <>
            <div className="section-label">Packet Transmission</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 10.5, color: 'var(--muted)' }}>
                Source Device
                <select
                  value={packetSrcId}
                  disabled={endpoints.length === 0}
                  onChange={(e) => onChangePacketSrc(e.target.value)}
                >
                  {endpoints.length === 0 ? (
                    <option value="">No endpoints</option>
                  ) : (
                    endpoints.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.interfaces.find((i) => i.ip)?.ip || d.routerId || 'No IP'})
                      </option>
                    ))
                  )}
                </select>
              </label>

              <label style={{ fontSize: 10.5, color: 'var(--muted)' }}>
                Destination Device
                <select
                  value={packetDstId}
                  disabled={endpoints.length === 0}
                  onChange={(e) => onChangePacketDst(e.target.value)}
                >
                  {endpoints.length === 0 ? (
                    <option value="">No endpoints</option>
                  ) : (
                    endpoints.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.interfaces.find((i) => i.ip)?.ip || d.routerId || 'No IP'})
                      </option>
                    ))
                  )}
                </select>
              </label>

              <button
                className="primary"
                disabled={!canTransmit}
                title={
                  !canTransmit
                    ? 'Add at least two endpoints with valid IPv4 addresses to transmit packets.'
                    : 'Transmit simulated packet'
                }
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
                onClick={onTransmitPacket}
              >
                <Send size={13} />
                Transmit Simulated Packet
              </button>
            </div>

            {blockingErrors.length > 0 && (
              <div
                style={{
                  marginTop: 8,
                  padding: 7,
                  border: '1px solid var(--red)',
                  background: 'var(--red-soft)',
                  fontSize: 10.5,
                }}
              >
                <strong>{blockingErrors.length} Blocking Config Error(s):</strong>{' '}
                {blockingErrors[0].message}
              </div>
            )}

            {lastPacketResult && (
              <div
                style={{
                  marginTop: 8,
                  padding: 8,
                  border: `1px solid ${lastPacketResult.delivered ? 'var(--green)' : 'var(--red)'}`,
                  background: lastPacketResult.delivered ? 'var(--green-soft)' : 'var(--red-soft)',
                  fontSize: 11,
                }}
              >
                <strong>{lastPacketResult.delivered ? 'DELIVERED' : 'DROPPED / UNREACHABLE'}</strong>
                <div style={{ marginTop: 3 }}>{lastPacketResult.reason}</div>
              </div>
            )}

            <div className="section-label">SPF Root Router</div>
            <select
              value={spfRootRouterId}
              disabled={routers.length === 0}
              onChange={(e) => onChangeSpfRootRouter(e.target.value)}
            >
              {routers.length === 0 ? (
                <option value="">No routers in topology</option>
              ) : (
                routers.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} (RID {r.routerId || 'Unset'})
                  </option>
                ))
              )}
            </select>

            <div className="section-label">Backbone Link Failure Lab</div>
            {routerLinks.length === 0 ? (
              <p style={{ fontSize: 11, color: 'var(--muted)' }}>
                No router-to-router backbone links in topology.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                {routerLinks.map((link) => {
                  const s = topology.devices.find((d) => d.id === link.sourceDeviceId);
                  const t = topology.devices.find((d) => d.id === link.targetDeviceId);
                  const isFailed = !link.enabled || failedLinkIds.has(link.id);
                  return (
                    <button
                      key={link.id}
                      onClick={() => onToggleLinkFailure(link.id)}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '6px 8px',
                        fontSize: 11,
                        borderColor: isFailed ? 'var(--red)' : 'var(--line-mid)',
                        background: isFailed ? 'var(--red-soft)' : 'var(--surface)',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <ShieldAlert size={12} color={isFailed ? 'var(--red)' : 'var(--green)'} />
                        {s?.name} ↔ {t?.name}
                      </span>
                      <span
                        style={{
                          color: isFailed ? 'var(--red)' : 'var(--muted)',
                          fontWeight: 700,
                        }}
                      >
                        {isFailed ? 'DOWN' : `C:${link.cost}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
