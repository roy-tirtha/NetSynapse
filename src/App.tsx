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
  appendTopologyChangeFrames,
  computeSimulationSnapshot,
  simulatePacketTransmission,
  validateTopology,
} from './engine/ospfEngine';
import {
  addDeviceToTopology,
  connectDevicesInTopology,
  deleteDeviceFromTopology,
  deleteLinkFromTopology,
  repairSelections,
} from './engine/topologyOps';
import {
  DeviceType,
  NetworkTopology,
  PacketTransmissionResult,
  ProtocolStateFrame,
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

  // Mode C: Authoritative Timeline & Simulation State
  const [failedLinkIds, setFailedLinkIds] = useState<Set<string>>(new Set());
  const [timelineEvents, setTimelineEvents] = useState<SimulationEvent[]>([]);
  const [timelineFrames, setTimelineFrames] = useState<ProtocolStateFrame[]>([]);
  const [lsaSeqCounter, setLsaSeqCounter] = useState<number>(0x80000002);

  const [spfRootRouterId, setSpfRootRouterId] = useState<string>('r-hr');
  const [spfStepIndex, setSpfStepIndex] = useState<number>(0);
  const [packetSrcId, setPacketSrcId] = useState<string>('pc-hr');
  const [packetDstId, setPacketDstId] = useState<string>('srv-fin');
  const [pendingPacket, setPendingPacket] = useState<PacketTransmissionResult | null>(null);
  const [lastPacketResult, setLastPacketResult] = useState<PacketTransmissionResult | null>(null);
  const [packetProgress, setPacketProgress] = useState<number>(0);

  // Coordinated Playback Clock
  const [activeEventIndex, setActiveEventIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [protocolPacketProgress, setProtocolPacketProgress] = useState<number>(0.5);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const validationIssues = useMemo(() => validateTopology(topology), [topology]);

  // Rebuild base simulation timeline when topology structure/config changes
  const applyNewTopology = (nextTopo: NetworkTopology, jumpToConverged = true) => {
    setTopology(nextTopo);
    const repaired = repairSelections(
      nextTopo,
      selectedDeviceId,
      selectedLinkId,
      packetSrcId,
      packetDstId,
      spfRootRouterId
    );
    setSelectedDeviceId(repaired.selectedDeviceId);
    setSelectedLinkId(repaired.selectedLinkId);
    setPacketSrcId(repaired.packetSrcId);
    setPacketDstId(repaired.packetDstId);
    setSpfRootRouterId(repaired.spfRootRouterId);
    setPendingPacket(null);
    setLastPacketResult(null);
    setPacketProgress(0);
    setIsPlaying(false);

    const freshFailed = new Set<string>();
    setFailedLinkIds(freshFailed);
    const snap = computeSimulationSnapshot(nextTopo, freshFailed);
    setTimelineEvents(snap.events);
    setTimelineFrames(snap.frames);
    setActiveEventIndex(
      jumpToConverged ? Math.max(0, snap.frames.length - 1) : 0
    );
    setProtocolPacketProgress(0.5);
  };

  // Initialize timeline on mount
  useEffect(() => {
    const snap = computeSimulationSnapshot(topology, failedLinkIds);
    setTimelineEvents(snap.events);
    setTimelineFrames(snap.frames);
    setActiveEventIndex(Math.max(0, snap.frames.length - 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Single coordinated requestAnimationFrame clock for protocol playback & packet movement
  useEffect(() => {
    if (!isPlaying && !pendingPacket) {
      lastFrameTimeRef.current = null;
      return;
    }

    const tick = (now: number) => {
      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = now;
      }
      const dt = now - lastFrameTimeRef.current;
      lastFrameTimeRef.current = now;

      if (pendingPacket && isPlaying) {
        const duration = 1600 / playbackSpeed;
        setPacketProgress((prev) => {
          const next = prev + dt / duration;
          if (next >= 1) {
            setLastPacketResult(pendingPacket);
            setPendingPacket(null);
            setIsPlaying(false);
            return 0;
          }
          return next;
        });
      } else if (isPlaying && timelineEvents.length > 0 && !pendingPacket) {
        const stepDuration = 850 / playbackSpeed;
        setProtocolPacketProgress((prev) => {
          const next = prev + dt / stepDuration;
          if (next >= 1) {
            setActiveEventIndex((idx) => {
              if (idx >= timelineEvents.length - 1) {
                setIsPlaying(false);
                return idx;
              }
              return idx + 1;
            });
            return 0;
          }
          return next;
        });
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastFrameTimeRef.current = null;
    };
  }, [isPlaying, pendingPacket, playbackSpeed, timelineEvents.length]);

  const activeFrame: ProtocolStateFrame | null =
    timelineFrames[activeEventIndex] || timelineFrames[timelineFrames.length - 1] || null;
  const activeEvent: SimulationEvent | null = timelineEvents[activeEventIndex] || null;

  const handleTransmitPacket = (
    srcOverride?: string,
    dstOverride?: string,
    frameOverride?: ProtocolStateFrame,
    failedOverride?: Set<string>
  ) => {
    const frameToUse = frameOverride || activeFrame;
    if (!frameToUse) return;
    const src = srcOverride || packetSrcId;
    const dst = dstOverride || packetDstId;
    const failedSet = failedOverride || failedLinkIds;

    const result = simulatePacketTransmission(
      topology,
      frameToUse,
      src,
      dst,
      failedSet,
      validationIssues
    );

    const newEv: SimulationEvent = {
      id: `ev-pkt-${Date.now()}`,
      step: timelineEvents.length + 1,
      timestampMs: (timelineEvents[timelineEvents.length - 1]?.timestampMs || 0) + 150,
      phase: 'Data',
      packetType: 'ICMP/Data',
      sourceDeviceId: src,
      targetDeviceId: dst,
      title: result.delivered ? 'Packet Delivered' : 'Packet Dropped',
      detail: result.reason,
    };

    const nextEvents = [...timelineEvents, newEv];
    const nextFrames = [...timelineFrames, { ...frameToUse, stepIndex: timelineFrames.length }];
    setTimelineEvents(nextEvents);
    setTimelineFrames(nextFrames);
    setActiveEventIndex(nextEvents.length - 1);

    setLastPacketResult(null);
    setPendingPacket(result);
    setPacketProgress(0.01);
    setIsPlaying(true);
    setInspectorTab('overview');
  };

  const handleToggleLinkFailure = (linkId: string) => {
    const link = topology.links.find((l) => l.id === linkId);
    if (!link) return;

    const nextFailed = new Set(failedLinkIds);
    const becomingDown = !nextFailed.has(linkId);
    if (becomingDown) nextFailed.add(linkId);
    else nextFailed.delete(linkId);
    setFailedLinkIds(nextFailed);
    setPendingPacket(null);
    setLastPacketResult(null);
    setPacketProgress(0);
    setIsPlaying(false);

    const updated = appendTopologyChangeFrames(
      topology,
      timelineEvents,
      timelineFrames,
      linkId,
      nextFailed,
      becomingDown,
      lsaSeqCounter
    );
    setLsaSeqCounter((s) => s + 1);
    setTimelineEvents(updated.events);
    setTimelineFrames(updated.frames);
    setActiveEventIndex(updated.events.length - 1);
  };

  const handleRunChapterAction = (chapter: LearningChapter) => {
    const routers = topology.devices.filter((d) => d.type === 'router');
    const endpoints = topology.devices.filter((d) => d.type === 'pc' || d.type === 'server');
    const backboneLinks = topology.links.filter((l) => {
      const s = topology.devices.find((d) => d.id === l.sourceDeviceId);
      const t = topology.devices.find((d) => d.id === l.targetDeviceId);
      return s?.type === 'router' && t?.type === 'router';
    });

    const targetRouterId =
      chapter.focusDeviceId && topology.devices.some((d) => d.id === chapter.focusDeviceId)
        ? chapter.focusDeviceId
        : routers[0]?.id || null;

    if (targetRouterId) {
      setSelectedDeviceId(targetRouterId);
      setSelectedLinkId(null);
      setSpfRootRouterId(targetRouterId);
    }
    setInspectorTab(chapter.inspectorTab);

    switch (chapter.actionKind) {
      case 'reset-enterprise':
        applyNewTopology(createEnterpriseTopology(), true);
        break;
      case 'focus-lan':
        if (targetRouterId) setSelectedDeviceId(targetRouterId);
        break;
      case 'play-hello': {
        const helloIdx = timelineEvents.findIndex((e) => e.phase === 'Discovery');
        setActiveEventIndex(helloIdx >= 0 ? helloIdx : 0);
        setProtocolPacketProgress(0);
        setIsPlaying(true);
        break;
      }
      case 'play-sync': {
        const fullIdx = timelineEvents.findIndex(
          (e) => e.phase === 'DatabaseSync' && e.packetType === 'LSAck'
        );
        setActiveEventIndex(fullIdx >= 0 ? fullIdx : Math.max(0, timelineEvents.length - 1));
        setIsPlaying(false);
        break;
      }
      case 'show-lsdb': {
        const lsdbIdx = timelineEvents.findIndex((e) => e.phase === 'SPF');
        setActiveEventIndex(lsdbIdx >= 0 ? lsdbIdx : Math.max(0, timelineEvents.length - 1));
        setInspectorTab('lsdb');
        break;
      }
      case 'run-spf': {
        const spfIdx = timelineEvents.findIndex((e) => e.phase === 'SPF');
        setActiveEventIndex(spfIdx >= 0 ? spfIdx : Math.max(0, timelineEvents.length - 1));
        setInspectorTab('spf');
        setSpfStepIndex(0);
        break;
      }
      case 'show-routing': {
        setActiveEventIndex(Math.max(0, timelineEvents.length - 1));
        setInspectorTab('routing');
        break;
      }
      case 'send-hr-fin': {
        const src =
          topology.devices.find((d) => d.id === 'pc-hr')?.id || endpoints[0]?.id || packetSrcId;
        const dst =
          topology.devices.find((d) => d.id === 'srv-fin')?.id ||
          endpoints[1]?.id ||
          packetDstId;
        const convergedIdx = Math.max(0, timelineFrames.length - 1);
        setActiveEventIndex(convergedIdx);
        if (src && dst) {
          handleTransmitPacket(src, dst, timelineFrames[convergedIdx]);
        }
        break;
      }
      case 'fail-it-fin': {
        const linkToFail =
          topology.links.find((l) => l.id === 'l-it-fin')?.id || backboneLinks[0]?.id;
        if (linkToFail && !failedLinkIds.has(linkToFail)) {
          handleToggleLinkFailure(linkToFail);
        }
        break;
      }
    }
  };

  const handleCanvasClickEmpty = (x: number, y: number) => {
    if (mode === 'designer' && pendingAddType) {
      const { topology: nextTopo, createdDeviceId } = addDeviceToTopology(
        topology,
        pendingAddType,
        x,
        y
      );
      applyNewTopology(nextTopo, true);
      setSelectedDeviceId(createdDeviceId);
      setSelectedLinkId(null);
      setPendingAddType(null);
      return;
    }
    setSelectedDeviceId(null);
    setSelectedLinkId(null);
  };

  const handleConnectDevices = (sourceId: string, targetId: string) => {
    const { topology: nextTopo, createdLinkId } = connectDevicesInTopology(
      topology,
      sourceId,
      targetId
    );
    setConnectSourceId(null);
    if (createdLinkId) {
      applyNewTopology(nextTopo, true);
      setSelectedLinkId(createdLinkId);
      setSelectedDeviceId(null);
    }
  };

  const handleSaveLocal = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(topology));
    setStatusNotice('Saved to LocalStorage');
    setTimeout(() => setStatusNotice(null), 2200);
  };

  const handleLoadLocal = () => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      applyNewTopology(JSON.parse(saved) as NetworkTopology, true);
      setStatusNotice('Loaded saved topology');
      setTimeout(() => setStatusNotice(null), 2200);
    } else {
      setStatusNotice('No saved topology found');
      setTimeout(() => setStatusNotice(null), 2200);
    }
  };

  const handleResetEnterprise = () => {
    applyNewTopology(createEnterpriseTopology(), true);
    setSelectedDeviceId('r-hr');
    setSelectedLinkId(null);
    setSpfRootRouterId('r-hr');
    setStatusNotice('Reset to Enterprise Template');
    setTimeout(() => setStatusNotice(null), 2200);
  };

  const selectedDevice = topology.devices.find((d) => d.id === selectedDeviceId) || null;
  const selectedLink = topology.links.find((l) => l.id === selectedLinkId) || null;
  const activeChapter = LEARNING_CHAPTERS[activeChapterIndex] || LEARNING_CHAPTERS[0];

  const spfTreeEdges = useMemo(() => {
    if (inspectorTab !== 'spf' || !activeFrame) return [];
    const routerId =
      (selectedDevice?.type === 'router' ? selectedDevice.id : null) || spfRootRouterId;
    const steps = activeFrame.spfStepsByRouter[routerId] || [];
    const step = steps[Math.min(spfStepIndex, Math.max(0, steps.length - 1))];
    return step?.treeEdges || [];
  }, [inspectorTab, activeFrame, selectedDevice, spfRootRouterId, spfStepIndex]);

  const workspaceClass = [
    'workspace',
    leftCollapsed ? 'left-collapsed' : '',
    rightCollapsed ? 'right-collapsed' : '',
    bottomCollapsed ? 'bottom-collapsed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const blockingErrorCount = validationIssues.filter((i) => i.blocking).length;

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
          <span className={`pill ${blockingErrorCount > 0 ? 'err' : 'ok'}`}>
            {blockingErrorCount > 0 ? `${blockingErrorCount} Config Errors` : 'OSPF Area 0 Ready'}
          </span>
          <button className="icon-btn" onClick={handleSaveLocal} title="Save topology locally">
            <Save size={14} />
          </button>
          <button className="icon-btn" onClick={handleLoadLocal} title="Load saved topology">
            <Upload size={14} />
          </button>
          <button
            className="icon-btn"
            onClick={handleResetEnterprise}
            title="Reset to enterprise template"
          >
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
          isEnterpriseTemplate={topology.id === 'enterprise-ospf-area0'}
          validationIssues={validationIssues}
          activeChapterIndex={activeChapterIndex}
          onSelectChapter={(idx) => {
            setActiveChapterIndex(idx);
            const ch = LEARNING_CHAPTERS[idx];
            if (ch?.focusDeviceId && topology.devices.some((d) => d.id === ch.focusDeviceId)) {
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
            applyNewTopology(
              {
                id: `custom-${Date.now()}`,
                name: 'Custom OSPF Topology',
                departments: [
                  { id: 'core', name: 'Core', subnet: '10.10.1.0/24', color: '#2563eb' },
                ],
                devices: [],
                links: [],
              },
              false
            );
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
            <div style={{ position: 'absolute', top: 42, right: 10, zIndex: 10 }}>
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
            protocolPacketProgress={protocolPacketProgress}
            activePacket={pendingPacket || lastPacketResult}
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
          activeFrame={activeFrame}
          selectedDevice={selectedDevice}
          selectedLink={selectedLink}
          activeChapter={activeChapter}
          spfRootRouterId={spfRootRouterId}
          spfStepIndex={spfStepIndex}
          onChangeSpfStep={setSpfStepIndex}
          failedLinkIds={failedLinkIds}
          lastPacketResult={lastPacketResult}
          onUpdateDevice={(updated) => {
            const nextTopo = {
              ...topology,
              devices: topology.devices.map((d) => (d.id === updated.id ? updated : d)),
            };
            applyNewTopology(nextTopo, true);
            setSelectedDeviceId(updated.id);
          }}
          onDeleteDevice={(deviceId) => {
            const nextTopo = deleteDeviceFromTopology(topology, deviceId);
            applyNewTopology(nextTopo, true);
          }}
          onUpdateLink={(updated) => {
            const nextTopo = {
              ...topology,
              links: topology.links.map((l) => (l.id === updated.id ? updated : l)),
            };
            applyNewTopology(nextTopo, true);
            setSelectedLinkId(updated.id);
          }}
          onDeleteLink={(linkId) => {
            const nextTopo = deleteLinkFromTopology(topology, linkId);
            applyNewTopology(nextTopo, true);
          }}
          onToggleLinkFailure={handleToggleLinkFailure}
        />

        <BottomTimeline
          collapsed={bottomCollapsed}
          onToggleCollapse={() => setBottomCollapsed((c) => !c)}
          events={timelineEvents}
          activeEventIndex={activeEventIndex}
          isPlaying={isPlaying}
          playbackSpeed={playbackSpeed}
          topology={topology}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onStepForward={() => {
            setIsPlaying(false);
            setProtocolPacketProgress(0.5);
            setActiveEventIndex((i) => Math.min(timelineEvents.length - 1, i + 1));
          }}
          onStepBack={() => {
            setIsPlaying(false);
            setProtocolPacketProgress(0.5);
            setActiveEventIndex((i) => Math.max(0, i - 1));
          }}
          onReset={() => {
            setIsPlaying(false);
            setPendingPacket(null);
            setLastPacketResult(null);
            setPacketProgress(0);
            setProtocolPacketProgress(0.5);
            setActiveEventIndex(0);
          }}
          onChangeSpeed={setPlaybackSpeed}
          onSelectEventIndex={(idx) => {
            setIsPlaying(false);
            setProtocolPacketProgress(0.5);
            setActiveEventIndex(idx);
          }}
        />
      </main>
    </div>
  );
}
