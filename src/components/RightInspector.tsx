import { ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { LearningChapter } from '../data/learningChapters';
import { prefixToMask } from '../engine/ipUtils';
import {
  Device,
  NetworkLink,
  NetworkTopology,
  PacketTransmissionResult,
  ProtocolStateFrame,
} from '../engine/types';
import { AppMode } from './TopologyCanvas';

export type InspectorTab = 'overview' | 'neighbors' | 'lsdb' | 'spf' | 'routing';

interface RightInspectorProps {
  mode: AppMode;
  collapsed: boolean;
  onToggleCollapse: () => void;
  activeTab: InspectorTab;
  onChangeTab: (tab: InspectorTab) => void;
  topology: NetworkTopology;
  activeFrame: ProtocolStateFrame | null;
  selectedDevice: Device | null;
  selectedLink: NetworkLink | null;
  activeChapter: LearningChapter;
  spfRootRouterId: string;
  spfStepIndex: number;
  onChangeSpfStep: (idx: number) => void;
  failedLinkIds: Set<string>;
  lastPacketResult: PacketTransmissionResult | null;
  onUpdateDevice: (device: Device) => void;
  onDeleteDevice: (deviceId: string) => void;
  onUpdateLink: (link: NetworkLink) => void;
  onDeleteLink: (linkId: string) => void;
  onToggleLinkFailure: (linkId: string) => void;
}

export function RightInspector({
  mode,
  collapsed,
  onToggleCollapse,
  activeTab,
  onChangeTab,
  topology,
  activeFrame,
  selectedDevice,
  selectedLink,
  activeChapter,
  spfRootRouterId,
  spfStepIndex,
  onChangeSpfStep,
  failedLinkIds,
  lastPacketResult,
  onUpdateDevice,
  onDeleteDevice,
  onUpdateLink,
  onDeleteLink,
  onToggleLinkFailure,
}: RightInspectorProps) {
  if (collapsed) {
    return (
      <aside className="panel panel-right">
        <div className="panel-header" style={{ justifyContent: 'center', padding: '8px 4px' }}>
          <button
            className="icon-btn"
            onClick={onToggleCollapse}
            title="Expand inspector"
            aria-label="Expand right inspector"
          >
            <ChevronLeft size={15} />
          </button>
        </div>
        <div className="collapsed-rail" onClick={onToggleCollapse}>
          Inspector
        </div>
      </aside>
    );
  }

  const activeRouter =
    (selectedDevice?.type === 'router' ? selectedDevice : null) ||
    topology.devices.find((d) => d.id === spfRootRouterId) ||
    topology.devices.find((d) => d.type === 'router') ||
    null;

  const spfSteps =
    activeRouter && activeFrame
      ? activeFrame.spfStepsByRouter[activeRouter.id] || []
      : [];
  const safeSpfIdx = Math.min(spfStepIndex, Math.max(0, spfSteps.length - 1));
  const currentSpfStep = spfSteps[safeSpfIdx] || null;
  const neighbors =
    activeRouter && activeFrame
      ? activeFrame.neighborsByRouter[activeRouter.id] || []
      : [];
  const routerLsdb =
    activeRouter && activeFrame
      ? activeFrame.lsdbByRouter[activeRouter.id] || []
      : [];
  const routingTable =
    activeRouter && activeFrame
      ? activeFrame.routingTablesByRouter[activeRouter.id] || []
      : [];

  const ospfTabsDisabled =
    Boolean(selectedLink) || (Boolean(selectedDevice) && selectedDevice?.type !== 'router');

  return (
    <aside className="panel panel-right">
      <div className="panel-header">
        <span className="panel-title">
          {selectedLink
            ? 'Link Inspector'
            : selectedDevice
              ? `${selectedDevice.name} · ${selectedDevice.type.toUpperCase()}`
              : 'Protocol Inspector'}
        </span>
        <button
          className="icon-btn"
          onClick={onToggleCollapse}
          title="Collapse inspector"
          aria-label="Collapse right inspector"
        >
          <ChevronRight size={15} />
        </button>
      </div>

      <div className="tab-bar">
        {(
          [
            { id: 'overview', label: mode === 'designer' ? 'Edit' : 'Overview' },
            { id: 'neighbors', label: 'Neighbors' },
            { id: 'lsdb', label: 'LSDB' },
            { id: 'spf', label: 'SPF' },
            { id: 'routing', label: 'Routes' },
          ] as const
        ).map((t) => {
          const isOspfTab = t.id !== 'overview';
          const disabled = isOspfTab && ospfTabsDisabled;
          return (
            <button
              key={t.id}
              className={`tab-btn ${activeTab === t.id ? 'active' : ''}`}
              disabled={disabled}
              title={
                disabled
                  ? 'Select a router to inspect OSPF protocol state'
                  : undefined
              }
              onClick={() => onChangeTab(t.id)}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="panel-body">
        {activeTab === 'overview' && (
          <>
            {selectedLink ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="section-label">Selected Network Link</div>
                <div className="kv-grid">
                  <span className="kv-key">Endpoints</span>
                  <span>
                    {topology.devices.find((d) => d.id === selectedLink.sourceDeviceId)?.name} ↔{' '}
                    {topology.devices.find((d) => d.id === selectedLink.targetDeviceId)?.name}
                  </span>
                  <span className="kv-key">OSPF Cost</span>
                  <input
                    type="number"
                    min={1}
                    max={65535}
                    aria-label="Link OSPF cost"
                    value={selectedLink.cost}
                    onChange={(e) =>
                      onUpdateLink({
                        ...selectedLink,
                        cost: Math.min(65535, Math.max(1, Number(e.target.value) || 1)),
                      })
                    }
                  />
                  <span className="kv-key">Bandwidth</span>
                  <span>{selectedLink.bandwidthMbps} Mbps</span>
                  <span className="kv-key">Status</span>
                  <span
                    className={`pill ${
                      !selectedLink.enabled || failedLinkIds.has(selectedLink.id) ? 'err' : 'ok'
                    }`}
                  >
                    {!selectedLink.enabled || failedLinkIds.has(selectedLink.id) ? 'DOWN' : 'UP'}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                  <button
                    className={
                      !selectedLink.enabled || failedLinkIds.has(selectedLink.id)
                        ? 'primary'
                        : 'danger'
                    }
                    style={{ flex: 1 }}
                    onClick={() => onToggleLinkFailure(selectedLink.id)}
                  >
                    {!selectedLink.enabled || failedLinkIds.has(selectedLink.id)
                      ? 'Restore Link'
                      : 'Simulate Link Failure'}
                  </button>
                  {mode === 'designer' && (
                    <button
                      className="danger icon-btn"
                      onClick={() => onDeleteLink(selectedLink.id)}
                      title="Delete Link"
                      aria-label="Delete Link"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            ) : selectedDevice ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="section-label">Device Properties</div>
                <div className="kv-grid">
                  <span className="kv-key">Name</span>
                  <input
                    aria-label="Device name"
                    value={selectedDevice.name}
                    disabled={mode !== 'designer'}
                    onChange={(e) => onUpdateDevice({ ...selectedDevice, name: e.target.value })}
                  />
                  <span className="kv-key">Department</span>
                  <select
                    aria-label="Device department"
                    value={selectedDevice.departmentId}
                    disabled={mode !== 'designer'}
                    onChange={(e) =>
                      onUpdateDevice({ ...selectedDevice, departmentId: e.target.value })
                    }
                  >
                    {topology.departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  {(selectedDevice.type === 'pc' || selectedDevice.type === 'server') && (
                    <>
                      <span className="kv-key">Gateway</span>
                      <input
                        aria-label="Default Gateway"
                        value={selectedDevice.defaultGateway || ''}
                        placeholder="e.g. 10.10.1.1"
                        disabled={mode !== 'designer'}
                        onChange={(e) =>
                          onUpdateDevice({ ...selectedDevice, defaultGateway: e.target.value })
                        }
                      />
                    </>
                  )}
                  {selectedDevice.type === 'router' && (
                    <>
                      <span className="kv-key">Router ID</span>
                      <input
                        aria-label="Router ID"
                        value={selectedDevice.routerId || ''}
                        disabled={mode !== 'designer'}
                        onChange={(e) =>
                          onUpdateDevice({ ...selectedDevice, routerId: e.target.value })
                        }
                      />
                      <span className="kv-key">OSPF Area</span>
                      <span>{selectedDevice.areaId || '0.0.0.0'} (Backbone)</span>
                      <span className="kv-key">OSPF State</span>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          style={{ width: 'auto' }}
                          checked={selectedDevice.ospfEnabled !== false}
                          disabled={mode !== 'designer'}
                          onChange={(e) =>
                            onUpdateDevice({ ...selectedDevice, ospfEnabled: e.target.checked })
                          }
                        />
                        <span>Enabled</span>
                      </label>
                    </>
                  )}
                </div>

                <div className="section-label">Interfaces ({selectedDevice.interfaces.length})</div>
                {selectedDevice.interfaces.map((iface, idx) => (
                  <div
                    key={iface.id}
                    style={{
                      padding: 6,
                      border: '1px solid var(--line-soft)',
                      background: 'var(--surface)',
                      display: 'grid',
                      gridTemplateColumns: '56px minmax(0, 1fr) 52px',
                      gap: 4,
                      alignItems: 'center',
                      fontSize: 11,
                    }}
                  >
                    <strong style={{ color: 'var(--ink-strong)' }}>{iface.name}</strong>
                    <input
                      aria-label={`${iface.name} IP`}
                      value={iface.ip}
                      placeholder="No L3 IP"
                      disabled={mode !== 'designer'}
                      onChange={(e) => {
                        const next = [...selectedDevice.interfaces];
                        next[idx] = { ...iface, ip: e.target.value };
                        onUpdateDevice({ ...selectedDevice, interfaces: next });
                      }}
                    />
                    <input
                      type="number"
                      min={0}
                      max={32}
                      aria-label={`${iface.name} Prefix`}
                      value={iface.prefixLen}
                      disabled={mode !== 'designer'}
                      onChange={(e) => {
                        const p = Math.max(0, Math.min(32, Number(e.target.value) || 0));
                        const next = [...selectedDevice.interfaces];
                        next[idx] = {
                          ...iface,
                          prefixLen: p,
                          subnetMask: prefixToMask(p),
                        };
                        onUpdateDevice({ ...selectedDevice, interfaces: next });
                      }}
                    />
                  </div>
                ))}

                {mode === 'designer' && (
                  <button
                    className="danger"
                    style={{
                      marginTop: 6,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                    }}
                    onClick={() => onDeleteDevice(selectedDevice.id)}
                  >
                    <Trash2 size={13} />
                    Delete Device
                  </button>
                )}
              </div>
            ) : mode === 'learning' ? (
              <div>
                <div className="section-label">Chapter {activeChapter.number} Overview</div>
                <div style={{ fontWeight: 700, color: 'var(--ink-strong)', marginBottom: 4 }}>
                  {activeChapter.title}
                </div>
                <p style={{ margin: '0 0 8px', fontSize: 11.5 }}>{activeChapter.summary}</p>
                <div className="section-label">Key Takeaways</div>
                <ul style={{ margin: 0, paddingLeft: 16, fontSize: 11.5 }}>
                  {activeChapter.keyTakeaways.map((item, i) => (
                    <li key={i} style={{ marginBottom: 4 }}>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div
                style={{
                  padding: 10,
                  border: '1px solid var(--line-soft)',
                  background: 'var(--surface)',
                  fontSize: 11.5,
                  color: 'var(--muted)',
                }}
              >
                {mode === 'designer'
                  ? 'Select a device or link on the canvas to edit its properties, or use the Topology Palette on the left to add and connect devices.'
                  : 'Select a device or link on the canvas to inspect its state, or transmit a packet from the Simulation Lab.'}
              </div>
            )}

            {lastPacketResult && lastPacketResult.hops.length > 0 && (
              <>
                <div className="section-label" style={{ marginTop: 12 }}>
                  Last Packet Hop Trace ({lastPacketResult.hopCount} Hops · Metric{' '}
                  {lastPacketResult.totalCost})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {lastPacketResult.hops.map((h, i) => (
                    <div
                      key={i}
                      style={{
                        padding: '5px 7px',
                        border: '1px solid var(--line-soft)',
                        background: 'var(--surface)',
                        fontSize: 11,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <strong>{h.deviceName}</strong>
                        <span style={{ color: h.action === 'Drop' ? 'var(--red)' : 'var(--green)' }}>
                          {h.action} · Hop {h.hopCount} (Metric {h.costAccumulated})
                        </span>
                      </div>
                      <div style={{ color: 'var(--muted)', fontSize: 10.5 }}>{h.note}</div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {activeTab === 'neighbors' && (
          <>
            <div className="section-label">
              OSPF Neighbors · {activeRouter?.name || 'None'} ({activeRouter?.routerId || '-'})
            </div>
            {neighbors.length === 0 ? (
              <p style={{ color: 'var(--muted)', fontSize: 11.5 }}>
                {activeRouter?.ospfEnabled === false
                  ? `OSPF is disabled on ${activeRouter.name}.`
                  : 'No active OSPF neighbors at this simulation step.'}
              </p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Peer</th>
                    <th>RID</th>
                    <th>Iface</th>
                    <th>Cost</th>
                    <th>State</th>
                  </tr>
                </thead>
                <tbody>
                  {neighbors.map((n) => (
                    <tr key={n.linkId}>
                      <td>
                        <strong>{n.deviceName}</strong>
                      </td>
                      <td>{n.routerId}</td>
                      <td>{n.interfaceName}</td>
                      <td>{n.cost}</td>
                      <td>
                        <span
                          className={`pill ${
                            n.state === 'Full'
                              ? 'ok'
                              : n.state === 'Down'
                                ? 'err'
                                : 'warn'
                          }`}
                        >
                          {n.state}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}

        {activeTab === 'lsdb' && (
          <>
            <div className="section-label">
              {activeRouter?.name || 'Router'} LSDB ({routerLsdb.length} Router-LSAs)
            </div>
            {routerLsdb.length === 0 ? (
              <p style={{ color: 'var(--muted)', fontSize: 11.5 }}>
                No Router-LSAs in this router&apos;s LSDB at the current step.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {routerLsdb.map((lsa) => (
                  <div
                    key={lsa.lsaId}
                    style={{
                      padding: 8,
                      border: '1px solid var(--line-mid)',
                      background: 'var(--surface)',
                      fontSize: 11,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <strong style={{ color: 'var(--ink-strong)' }}>
                        LSA {lsa.advertisingDeviceName} ({lsa.lsaId})
                      </strong>
                      <span style={{ color: 'var(--muted)' }}>
                        0x{lsa.sequenceNumber.toString(16)}
                      </span>
                    </div>
                    <div style={{ color: 'var(--muted)', marginBottom: 3 }}>
                      P2P Links:{' '}
                      {lsa.links.map((l) => `${l.targetDeviceName}(${l.cost})`).join(', ') || 'None'}
                    </div>
                    <div style={{ color: 'var(--green)' }}>
                      Stub LANs: {lsa.stubSubnets.map((s) => s.subnet).join(', ') || 'None'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === 'spf' && (
          <>
            <div className="section-label">
              Dijkstra SPF Tree · Root {activeRouter?.name || '-'}
            </div>
            {spfSteps.length === 0 ? (
              <p style={{ color: 'var(--muted)', fontSize: 11.5 }}>
                SPF has not yet executed on {activeRouter?.name || 'this router'} at the current simulation step. Advance playback or click Step to reach SPF calculation.
              </p>
            ) : (
              <>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                    marginBottom: 8,
                  }}
                >
                  <button
                    disabled={safeSpfIdx <= 0}
                    onClick={() => onChangeSpfStep(Math.max(0, safeSpfIdx - 1))}
                  >
                    Prev
                  </button>
                  <span style={{ fontSize: 11, fontWeight: 700 }}>
                    Step {safeSpfIdx + 1} / {spfSteps.length}
                  </span>
                  <button
                    className="primary"
                    disabled={safeSpfIdx >= spfSteps.length - 1}
                    onClick={() => onChangeSpfStep(Math.min(spfSteps.length - 1, safeSpfIdx + 1))}
                  >
                    Next
                  </button>
                </div>

                {currentSpfStep && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div
                      style={{
                        padding: 8,
                        background: 'var(--surface)',
                        border: '1px solid var(--blue)',
                        fontSize: 11.5,
                      }}
                    >
                      {currentSpfStep.description}
                    </div>
                    <div className="section-label">Tentative Candidate List</div>
                    {currentSpfStep.tentative.length === 0 ? (
                      <div style={{ color: 'var(--muted)', fontSize: 11 }}>
                        Tentative list empty — SPT complete.
                      </div>
                    ) : (
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Router</th>
                            <th>Metric</th>
                            <th>Next Hop</th>
                          </tr>
                        </thead>
                        <tbody>
                          {currentSpfStep.tentative.map((c) => (
                            <tr key={c.deviceId}>
                              <td>{c.deviceName}</td>
                              <td>{c.cost}</td>
                              <td>
                                {topology.devices.find((d) => d.id === c.nextHopDeviceId)?.name ||
                                  'Direct'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                )}
              </>
            )}
          </>
        )}

        {activeTab === 'routing' && (
          <>
            <div className="section-label">
              Routing Table · {activeRouter?.name || '-'} ({routingTable.length} routes)
            </div>
            {routingTable.length === 0 ? (
              <p style={{ color: 'var(--muted)', fontSize: 11.5 }}>
                No routes installed on {activeRouter?.name || 'this router'} at this step.
              </p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Subnet</th>
                    <th>Next Hop</th>
                    <th>Iface</th>
                    <th>Metric</th>
                    <th>Proto</th>
                  </tr>
                </thead>
                <tbody>
                  {routingTable.map((r, idx) => (
                    <tr key={`${r.destinationSubnet}-${idx}`}>
                      <td>
                        <strong>{r.destinationSubnet}</strong>
                        <div style={{ fontSize: 9.5, color: 'var(--muted)' }}>
                          {r.destinationName}
                        </div>
                      </td>
                      <td>{r.nextHopDeviceName}</td>
                      <td>{r.outInterface}</td>
                      <td>
                        <strong>{r.cost}</strong>
                      </td>
                      <td>
                        <span
                          className={`pill ${r.protocol === 'OSPF' ? 'ok' : ''}`}
                          style={{ padding: '2px 5px', fontSize: 9.5 }}
                        >
                          {r.protocol === 'Connected' ? 'CONN' : r.protocol}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
