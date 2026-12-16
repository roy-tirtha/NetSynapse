import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Cpu,
  Moon,
  PenTool,
  PlayCircle,
  RotateCcw,
  Save,
  Sun,
  Upload,
} from 'lucide-react';
import { BottomTimeline } from './components/BottomTimeline';
import { LeftSidebar } from './components/LeftSidebar';
import { InspectorTab, RightInspector } from './components/RightInspector';
import { AppMode, TopologyCanvas } from './components/TopologyCanvas';
import { LEARNING_CHAPTERS, LearningChapter } from './data/learningChapters';
import { createEnterpriseTopology } from './engine/enterpriseTemplate';
import {
  computeSimulationSnapshot,
  simulatePacketTransmission,
} from './engine/ospfEngine';
import {
  Device,
  DeviceType,
  NetworkLink,
  NetworkTopology,
  PacketTransmissionResult,
  SimulationEvent,
} from './engine/types';

const STORAGE_KEY = 'netsynapse:topology:v1';
const THEME_KEY = 'netsynapse:theme:v1';

const DEPT_COLORS = ['#2563eb', '#0d9488', '#d97706', '#7c3aed', '#db2777', '#059669'];

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });

  const [mode, setMode] = useState<AppMode>('learning');
  const [topology, setTopology] = useState<NetworkTopology>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved) as NetworkTopology;
    } catch {
      // ignore invalid storage
    }
    return createEnterpriseTopology();
  });

  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [bottomCollapsed, setBottomCollapsed] = useState(false);

  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>('r-hr');
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('overview');

  // Mode A: Guided Learning
  const [activeChapterIndex, setActiveChapterIndex] = useState(0);

  // Mode B: Designer
  const [pendingAddType, setPendingAddType] = useState<DeviceType | null>(null);
  const [isConnectMode, setIsConnectMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);

  // Mode C: Live Simulation
  const [failedLinkIds, setFailedLinkIds] = useState<Set<string>>(new Set());
  const [extraEvents, setExtraEvents] = useState<SimulationEvent[]>([]);
  const [spfRootRouterId, setSpfRootRouterId] = useState<string>('r-hr');
  const [spfStepIndex, setSpfStepIndex] = useState<number>(0);
  const [packetSrcId, setPacketSrcId] = useState<string>('pc-hr');
  const [packetDstId, setPacketDstId] = useState<string>('srv-fin');
  const [lastPacketResult, setLastPacketResult] = useState<PacketTransmissionResult | null>(null);
  const [packetProgress, setPacketProgress] = useState<number>(0);

  // Playback
  const [activeEventIndex, setActiveEventIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const packetFrame = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const snapshot = useMemo(
    () => computeSimulationSnapshot(topology, failedLinkIds),
    [topology, failedLinkIds]
  );

  const allEvents = useMemo(
    () =>
      [...snapshot.events, ...extraEvents].map((ev, idx) => ({
        ...ev,
        step: idx + 1,
      })),
    [snapshot.events, extraEvents]
  );

  const activeEvent = allEvents[activeEventIndex] || null;

  // Auto-advance playback timer
  useEffect(() => {
    if (!isPlaying || allEvents.length === 0) return;
    const intervalMs = Math.max(250, Math.round(900 / playbackSpeed));
    const timer = window.setInterval(() => {
      setActiveEventIndex((prev) => {
        if (prev >= allEvents.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, playbackSpeed, allEvents.length]);

  // Animate packet dot when a packet is transmitted
  const triggerPacketAnimation = (result: PacketTransmissionResult) => {
    if (packetFrame.current !== null) cancelAnimationFrame(packetFrame.current);
    setLastPacketResult(result);
    setPacketProgress(result.pathLinkIds.length ? 0.01 : 0);
    const start = performance.now();
    const duration = 1800 / playbackSpeed;
    const frame = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setPacketProgress(p);
      if (p < 1) {
        packetFrame.current = requestAnimationFrame(frame);
      } else {
        packetFrame.current = null;
        setPacketProgress(0);
      }
    };
    if (result.pathLinkIds.length) packetFrame.current = requestAnimationFrame(frame);
  };

  useEffect(() => () => {
    if (packetFrame.current !== null) cancelAnimationFrame(packetFrame.current);
  }, []);

  const handleTransmitPacket = (srcOverride?: string, dstOverride?: string) => {
    const src = srcOverride || packetSrcId;
    const dst = dstOverride || packetDstId;
    const result = simulatePacketTransmission(topology, snapshot, src, dst, failedLinkIds);
    triggerPacketAnimation(result);
    setInspectorTab('overview');

    const newEv: SimulationEvent = {
      id: `ev-pkt-${Date.now()}`,
      step: allEvents.length + 1,
      timestampMs: (allEvents[allEvents.length - 1]?.timestampMs || 0) + 150,
      phase: 'Data',
      packetType: 'ICMP/Data',
      sourceDeviceId: src,
      targetDeviceId: dst,
      title: result.delivered ? 'Packet Delivered' : 'Packet Dropped',
      detail: result.reason,
    };
    setExtraEvents((prev) => [...prev, newEv]);
    setActiveEventIndex(allEvents.length);
  };

  const handleToggleLinkFailure = (linkId: string) => {
    const link = topology.links.find((l) => l.id === linkId);
    if (!link) return;
    const s = topology.devices.find((d) => d.id === link.sourceDeviceId)?.name || link.sourceDeviceId;
    const t = topology.devices.find((d) => d.id === link.targetDeviceId)?.name || link.targetDeviceId;

    const next = new Set(failedLinkIds);
    const becomingDown = !next.has(linkId);
    if (becomingDown) next.add(linkId);
    else next.delete(linkId);
    setFailedLinkIds(next);

    const newEv: SimulationEvent = {
      id: `ev-fail-${Date.now()}`,
      step: allEvents.length + 1,
      timestampMs: (allEvents[allEvents.length - 1]?.timestampMs || 0) + 120,
      phase: becomingDown ? 'Failure' : 'Recovery',
      sourceDeviceId: link.sourceDeviceId,
      targetDeviceId: link.targetDeviceId,
      linkId: link.id,
      title: becomingDown ? `Link Down: ${s} ↔ ${t}` : `Link Restored: ${s} ↔ ${t}`,
      detail: becomingDown
        ? `Link ${s} ↔ ${t} failed. OSPF floods updated LSAs and recomputes SPF.`
        : `Link ${s} ↔ ${t} restored. OSPF re-establishes adjacency and reconverges.`,
    };
    setExtraEvents((prev) => [...prev, newEv]);
    setActiveEventIndex(allEvents.length);
  };

  const handleRunChapterAction = (chapter: LearningChapter) => {
    if (chapter.focusDeviceId) {
      setSelectedDeviceId(chapter.focusDeviceId);
      setSelectedLinkId(null);
      setSpfRootRouterId(chapter.focusDeviceId);
    }
    setInspectorTab(chapter.inspectorTab);

    switch (chapter.actionKind) {
      case 'reset-enterprise':
        setTopology(createEnterpriseTopology());
        setFailedLinkIds(new Set());
        setExtraEvents([]);
        setLastPacketResult(null);
        break;
      case 'focus-lan':
        setSelectedDeviceId('r-it');
        break;
      case 'play-hello':
        setActiveEventIndex(0);
        setIsPlaying(true);
        break;
      case 'play-sync':
        setActiveEventIndex(Math.min(6, allEvents.length - 1));
        break;
      case 'show-lsdb':
        setInspectorTab('lsdb');
        break;
      case 'run-spf':
        setInspectorTab('spf');
        setSpfStepIndex(0);
        break;
      case 'show-routing':
        setInspectorTab('routing');
        break;
      case 'send-hr-fin':
        setFailedLinkIds(new Set());
        handleTransmitPacket('pc-hr', 'srv-fin');
        break;
      case 'fail-it-fin':
        if (!failedLinkIds.has('l-it-fin')) {
          handleToggleLinkFailure('l-it-fin');
        }
        setTimeout(() => {
          const freshSnap = computeSimulationSnapshot(
            topology,
            new Set([...failedLinkIds, 'l-it-fin'])
          );
          const res = simulatePacketTransmission(
            topology,
            freshSnap,
            'pc-hr',
            'srv-fin',
            new Set([...failedLinkIds, 'l-it-fin'])
          );
          triggerPacketAnimation(res);
        }, 120);
        break;
    }
  };

  const handleCanvasClickEmpty = (x: number, y: number) => {
    if (mode === 'designer' && pendingAddType) {
      const count = topology.devices.filter((d) => d.type === pendingAddType).length + 1;
      const prefix =
        pendingAddType === 'router'
          ? 'R'
          : pendingAddType === 'switch'
            ? 'SW'
            : pendingAddType === 'server'
              ? 'SRV'
              : 'PC';
      const id = `${pendingAddType}-${Date.now()}`;
      const defaultDept = topology.departments[0]?.id || 'hr';
      const newDevice: Device = {
        id,
        name: `${prefix}-${count}`,
        type: pendingAddType,
        departmentId: defaultDept,
        x,
        y,
        routerId: pendingAddType === 'router' ? `10.0.0.${count}` : undefined,
        ospfEnabled: pendingAddType === 'router' ? true : undefined,
        areaId: pendingAddType === 'router' ? '0.0.0.0' : undefined,
        interfaces:
          pendingAddType === 'pc' || pendingAddType === 'server'
            ? [
                {
                  id: `${id}-eth0`,
                  name: 'Eth0',
                  ip: `10.10.1.${100 + count}`,
                  subnetMask: '255.255.255.0',
                  prefixLen: 24,
                  ospfEnabled: false,
                  cost: 1,
                },
              ]
            : [],
      };
      setTopology((prev) => ({ ...prev, devices: [...prev.devices, newDevice] }));
      setSelectedDeviceId(id);
      setSelectedLinkId(null);
      setPendingAddType(null);
      return;
    }
    setSelectedDeviceId(null);
    setSelectedLinkId(null);
  };

  const handleConnectDevices = (sourceId: string, targetId: string) => {
    const src = topology.devices.find((d) => d.id === sourceId);
    const dst = topology.devices.find((d) => d.id === targetId);
    if (!src || !dst) return;

    const alreadyLinked = topology.links.some(
      (l) =>
        (l.sourceDeviceId === sourceId && l.targetDeviceId === targetId) ||
        (l.sourceDeviceId === targetId && l.targetDeviceId === sourceId)
    );
    if (alreadyLinked) {
      setConnectSourceId(null);
      return;
    }

    const linkId = `l-${Date.now()}`;
    const isBackbone = src.type === 'router' && dst.type === 'router';
    const srcIfId = `${src.id}-if-${src.interfaces.length + 1}`;
    const dstIfId = `${dst.id}-if-${dst.interfaces.length + 1}`;
    const cost = isBackbone ? 10 : 1;

    const newLink: NetworkLink = {
      id: linkId,
      sourceDeviceId: src.id,
      sourceInterfaceId: srcIfId,
      targetDeviceId: dst.id,
      targetInterfaceId: dstIfId,
      cost,
      bandwidthMbps: 1000,
      enabled: true,
    };

    const nextDevices = topology.devices.map((d) => {
      if (d.id === src.id) {
        return {
          ...d,
          interfaces: [
            ...d.interfaces,
            {
              id: srcIfId,
              name: `Gig0/${d.interfaces.length}`,
              ip: isBackbone ? `172.16.${topology.links.length + 10}.1` : '',
              subnetMask: isBackbone ? '255.255.255.252' : '255.255.255.0',
              prefixLen: isBackbone ? 30 : 24,
              ospfEnabled: d.type === 'router',
              cost,
              linkId,
            },
          ],
        };
      }
      if (d.id === dst.id) {
        return {
          ...d,
          interfaces: [
            ...d.interfaces,
            {
              id: dstIfId,
              name: `Gig0/${d.interfaces.length}`,
              ip: isBackbone ? `172.16.${topology.links.length + 10}.2` : '',
              subnetMask: isBackbone ? '255.255.255.252' : '255.255.255.0',
              prefixLen: isBackbone ? 30 : 24,
              ospfEnabled: d.type === 'router',
              cost,
              linkId,
            },
          ],
        };
      }
      return d;
    });

    setTopology((prev) => ({
      ...prev,
      devices: nextDevices,
      links: [...prev.links, newLink],
    }));
    setConnectSourceId(null);
    setSelectedLinkId(linkId);
    setSelectedDeviceId(null);
  };

  const handleSaveLocal = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(topology));
    setStatusNotice('Saved to LocalStorage');
    setTimeout(() => setStatusNotice(null), 2200);
  };

  const handleLoadLocal = () => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      setTopology(JSON.parse(saved) as NetworkTopology);
      setFailedLinkIds(new Set());
      setExtraEvents([]);
      setStatusNotice('Loaded saved topology');
      setTimeout(() => setStatusNotice(null), 2200);
    }
  };

  const handleResetEnterprise = () => {
    setTopology(createEnterpriseTopology());
    setFailedLinkIds(new Set());
    setExtraEvents([]);
    setLastPacketResult(null);
    setSelectedDeviceId('r-hr');
    setSelectedLinkId(null);
    setSpfRootRouterId('r-hr');
    setStatusNotice('Reset to Enterprise Template');
    setTimeout(() => setStatusNotice(null), 2200);
  };

  const selectedDevice = topology.devices.find((d) => d.id === selectedDeviceId) || null;
  const selectedLink = topology.links.find((l) => l.id === selectedLinkId) || null;
  const activeChapter = LEARNING_CHAPTERS[activeChapterIndex] || LEARNING_CHAPTERS[0];

  // Show SPF tree edges on canvas when SPF tab is open
  const spfTreeEdges = useMemo(() => {
    if (inspectorTab !== 'spf') return [];
    const routerId =
      (selectedDevice?.type === 'router' ? selectedDevice.id : null) || spfRootRouterId;
    const steps = snapshot.spfStepsByRouter[routerId] || [];
    const step = steps[Math.min(spfStepIndex, Math.max(0, steps.length - 1))];
    return step?.treeEdges || [];
  }, [inspectorTab, selectedDevice, spfRootRouterId, snapshot.spfStepsByRouter, spfStepIndex]);

  const workspaceClass = [
    'workspace',
    leftCollapsed ? 'left-collapsed' : '',
    rightCollapsed ? 'right-collapsed' : '',
    bottomCollapsed ? 'bottom-collapsed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const errorCount = snapshot.validationIssues.filter((i) => i.severity === 'error').length;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <Cpu size={17} />
          </div>
          <div className="brand-title">
            <h1>NETSYNAPSE</h1>
            <span>Enterprise OSPF Area 0 Simulator</span>
          </div>
        </div>

        <nav className="mode-tabs" aria-label="Application Modes">
          <button
            className={`mode-tab ${mode === 'learning' ? 'active' : ''}`}
            onClick={() => setMode('learning')}
          >
            <BookOpen size={13} />
            Guided Learning
          </button>
          <button
            className={`mode-tab ${mode === 'designer' ? 'active' : ''}`}
            onClick={() => {
              setMode('designer');
              setInspectorTab('overview');
            }}
          >
            <PenTool size={13} />
            Network Designer
          </button>
          <button
            className={`mode-tab ${mode === 'simulation' ? 'active' : ''}`}
            onClick={() => setMode('simulation')}
          >
            <PlayCircle size={13} />
            Live Simulation
          </button>
        </nav>

        <div className="topbar-actions">
          <span className={`pill ${errorCount > 0 ? 'err' : 'ok'}`}>
            {errorCount > 0 ? `${errorCount} Config Errors` : 'OSPF Area 0 Ready'}
          </span>
          <button className="icon-btn" onClick={handleSaveLocal} title="Save topology locally">
            <Save size={14} />
          </button>
          <button className="icon-btn" onClick={handleLoadLocal} title="Load saved topology">
            <Upload size={14} />
          </button>
          <button className="icon-btn" onClick={handleResetEnterprise} title="Reset to enterprise template">
            <RotateCcw size={14} />
          </button>
          <button
            className="icon-btn"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            title={`Switch to ${theme === 'dark' ? 'Light Paper' : 'Dark Blueprint'} theme`}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        </div>
      </header>

      <main className={workspaceClass}>
        <LeftSidebar
          mode={mode}
          collapsed={leftCollapsed}
          onToggleCollapse={() => setLeftCollapsed((c) => !c)}
          topology={topology}
          validationIssues={snapshot.validationIssues}
          activeChapterIndex={activeChapterIndex}
          onSelectChapter={(idx) => {
            setActiveChapterIndex(idx);
            const ch = LEARNING_CHAPTERS[idx];
            if (ch?.focusDeviceId) {
              setSelectedDeviceId(ch.focusDeviceId);
              setSelectedLinkId(null);
            }
            if (ch?.inspectorTab) setInspectorTab(ch.inspectorTab);
          }}
          onRunChapterAction={handleRunChapterAction}
          pendingAddType={pendingAddType}
          onSetPendingAddType={(t) => {
            setPendingAddType(t);
            setIsConnectMode(false);
            setConnectSourceId(null);
          }}
          isConnectMode={isConnectMode}
          onToggleConnectMode={() => {
            setIsConnectMode((c) => !c);
            setConnectSourceId(null);
            setPendingAddType(null);
          }}
          onAddDepartment={(name, subnet) => {
            const id = `dept-${Date.now()}`;
            const color = DEPT_COLORS[topology.departments.length % DEPT_COLORS.length];
            setTopology((prev) => ({
              ...prev,
              departments: [...prev.departments, { id, name, subnet, color }],
            }));
          }}
          onLoadEmptyTopology={() => {
            setTopology({
              id: `custom-${Date.now()}`,
              name: 'Custom OSPF Topology',
              departments: [{ id: 'core', name: 'Core', subnet: '10.10.1.0/24', color: '#2563eb' }],
              devices: [],
              links: [],
            });
            setSelectedDeviceId(null);
            setSelectedLinkId(null);
            setFailedLinkIds(new Set());
            setExtraEvents([]);
            setLastPacketResult(null);
          }}
          packetSrcId={packetSrcId}
          packetDstId={packetDstId}
          onChangePacketSrc={setPacketSrcId}
          onChangePacketDst={setPacketDstId}
          onTransmitPacket={() => handleTransmitPacket()}
          lastPacketResult={lastPacketResult}
          failedLinkIds={failedLinkIds}
          onToggleLinkFailure={handleToggleLinkFailure}
          spfRootRouterId={spfRootRouterId}
          onChangeSpfRootRouter={(id) => {
            setSpfRootRouterId(id);
            setSpfStepIndex(0);
            setSelectedDeviceId(id);
            setInspectorTab('spf');
          }}
        />

        <section className="panel panel-canvas">
          {statusNotice && (
            <div
              style={{
                position: 'absolute',
                top: 42,
                right: 10,
                zIndex: 10,
              }}
            >
              <span className="pill ok">{statusNotice}</span>
            </div>
          )}
          <TopologyCanvas
            topology={topology}
            mode={mode}
            selectedDeviceId={selectedDeviceId}
            selectedLinkId={selectedLinkId}
            connectSourceId={connectSourceId}
            isConnectMode={isConnectMode}
            failedLinkIds={failedLinkIds}
            activeEvent={activeEvent}
            activePacket={lastPacketResult}
            packetProgress={packetProgress}
            spfTreeEdges={spfTreeEdges}
            onSelectDevice={(id) => {
              if (mode === 'designer' && isConnectMode && !connectSourceId) {
                setConnectSourceId(id);
                return;
              }
              setSelectedDeviceId(id);
              setSelectedLinkId(null);
              const dev = topology.devices.find((d) => d.id === id);
              if (dev?.type === 'router') {
                setSpfRootRouterId(dev.id);
              }
            }}
            onSelectLink={(id) => {
              setSelectedLinkId(id);
              setSelectedDeviceId(null);
              setInspectorTab('overview');
            }}
            onMoveDevice={(id, x, y) => {
              setTopology((prev) => ({
                ...prev,
                devices: prev.devices.map((d) => (d.id === id ? { ...d, x, y } : d)),
              }));
            }}
            onConnectDevices={handleConnectDevices}
            onCanvasClickEmpty={handleCanvasClickEmpty}
          />
        </section>

        <RightInspector
          mode={mode}
          collapsed={rightCollapsed}
          onToggleCollapse={() => setRightCollapsed((c) => !c)}
          activeTab={inspectorTab}
          onChangeTab={setInspectorTab}
          topology={topology}
          snapshot={snapshot}
          selectedDevice={selectedDevice}
          selectedLink={selectedLink}
          activeChapter={activeChapter}
          spfRootRouterId={spfRootRouterId}
          spfStepIndex={spfStepIndex}
          onChangeSpfStep={setSpfStepIndex}
          failedLinkIds={failedLinkIds}
          lastPacketResult={lastPacketResult}
          onUpdateDevice={(updated) => {
            setTopology((prev) => ({
              ...prev,
              devices: prev.devices.map((d) => (d.id === updated.id ? updated : d)),
            }));
          }}
          onDeleteDevice={(deviceId) => {
            setTopology((prev) => ({
              ...prev,
              devices: prev.devices.filter((d) => d.id !== deviceId),
              links: prev.links.filter((l) => l.sourceDeviceId !== deviceId && l.targetDeviceId !== deviceId),
            }));
            const removed = topology.links.filter((l) => l.sourceDeviceId === deviceId || l.targetDeviceId === deviceId).map((l) => l.id);
            setTopology((prev) => ({ ...prev, devices: prev.devices.map((d) => ({ ...d, interfaces: d.interfaces.filter((i) => !i.linkId || !removed.includes(i.linkId)) })) }));
            setFailedLinkIds((prev) => new Set([...prev].filter((id) => !removed.includes(id))));
            if (selectedDeviceId === deviceId) setSelectedDeviceId(null);
            if (packetSrcId === deviceId) setPacketSrcId('');
            if (packetDstId === deviceId) setPacketDstId('');
            setLastPacketResult(null);
            setActiveEventIndex(0);
          }}
          onUpdateLink={(updated) => {
            setTopology((prev) => ({
              ...prev,
              links: prev.links.map((l) => (l.id === updated.id ? updated : l)),
            }));
          }}
          onDeleteLink={(linkId) => {
            setTopology((prev) => ({
              ...prev,
              links: prev.links.filter((l) => l.id !== linkId),
              devices: prev.devices.map((d) => ({ ...d, interfaces: d.interfaces.filter((i) => i.linkId !== linkId) })),
            }));
            setFailedLinkIds((prev) => new Set([...prev].filter((id) => id !== linkId)));
            setLastPacketResult(null);
            setActiveEventIndex(0);
            if (selectedLinkId === linkId) setSelectedLinkId(null);
          }}
          onToggleLinkFailure={handleToggleLinkFailure}
        />

        <BottomTimeline
          collapsed={bottomCollapsed}
          onToggleCollapse={() => setBottomCollapsed((c) => !c)}
          events={allEvents}
          activeEventIndex={activeEventIndex}
          isPlaying={isPlaying}
          playbackSpeed={playbackSpeed}
          topology={topology}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onStepForward={() => {
            setIsPlaying(false);
            setActiveEventIndex((i) => Math.min(allEvents.length - 1, i + 1));
          }}
          onStepBack={() => {
            setIsPlaying(false);
            setActiveEventIndex((i) => Math.max(0, i - 1));
          }}
          onReset={() => {
            setIsPlaying(false);
            setActiveEventIndex(0);
            setPacketProgress(0);
          }}
          onChangeSpeed={setPlaybackSpeed}
          onSelectEventIndex={(idx) => {
            setIsPlaying(false);
            setActiveEventIndex(idx);
          }}
        />
      </main>
    </div>
  );
}
