import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  loadTopologyFromStorage,
  saveTopologyToStorage,
  THEME_KEY,
} from './engine/persistence';
import {
  addDeviceToTopology,
  connectDevicesInTopology,
  deleteDeviceFromTopology,
  deleteLinkFromTopology,
  repairSelections,
} from './engine/topologyOps';
import {
  Device,
  DeviceType,
  NetworkTopology,
  PacketTransmissionResult,
  ProtocolStateFrame,
  SimulationEvent,
} from './engine/types';

const DEPT_COLORS = ['#2563eb', '#0d9488', '#d97706', '#7c3aed', '#db2777', '#059669'];

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [mode, setMode] = useState<AppMode>('learning');

  const initialTopology = useMemo(() => {
    const loaded = loadTopologyFromStorage();
    return loaded.ok ? loaded.topology : createEnterpriseTopology();
  }, []);

  const initialSelection = useMemo(
    () =>
      repairSelections(
        initialTopology,
        'r-hr',
        null,
        'pc-hr',
        'srv-fin',
        'r-hr'
      ),
    [initialTopology]
  );

  const [topology, setTopology] = useState<NetworkTopology>(initialTopology);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [bottomCollapsed, setBottomCollapsed] = useState(false);

  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(
    initialSelection.selectedDeviceId
  );
  const [selectedLinkId, setSelectedLinkId] = useState<string | null>(
    initialSelection.selectedLinkId
  );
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

  const [spfRootRouterId, setSpfRootRouterId] = useState<string>(
    initialSelection.spfRootRouterId
  );
  const [spfStepIndex, setSpfStepIndex] = useState<number>(0);
  const [packetSrcId, setPacketSrcId] = useState<string>(initialSelection.packetSrcId);
  const [packetDstId, setPacketDstId] = useState<string>(initialSelection.packetDstId);

  const [pendingPacket, setPendingPacket] = useState<{
    result: PacketTransmissionResult;
    frame: ProtocolStateFrame;
  } | null>(null);
  const [lastPacketResult, setLastPacketResult] = useState<PacketTransmissionResult | null>(null);
  const [packetProgress, setPacketProgress] = useState<number>(0);

  // Coordinated Playback Clock
  const [activeEventIndex, setActiveEventIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [protocolPacketProgress, setProtocolPacketProgress] = useState<number>(0.5);

  const [statusNotice, setStatusNotice] = useState<{ text: string; isError?: boolean } | null>(
    null
  );
  const [pendingConfirm, setPendingConfirm] = useState<{
    label: string;
    onConfirm: () => void;
  } | null>(null);

  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number | null>(null);
  const packetProgressRef = useRef<number>(0);
  const protocolProgressRef = useRef<number>(0.5);

  const showNotice = useCallback((text: string, isError = false) => {
    setStatusNotice({ text, isError });
    window.setTimeout(() => {
      setStatusNotice((curr) => (curr?.text === text ? null : curr));
    }, 2600);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore storage write errors for theme preference
    }
  }, [theme]);

  const validationIssues = useMemo(() => validateTopology(topology), [topology]);

  const applyProtocolTopologyChange = useCallback(
    (nextTopo: NetworkTopology, jumpToConverged = true, markDirty = true) => {
      setTopology(nextTopo);
      if (markDirty) setHasUnsavedChanges(true);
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
      packetProgressRef.current = 0;
      setPacketProgress(0);
      setIsPlaying(false);

      const freshFailed = new Set<string>();
      setFailedLinkIds(freshFailed);
      const snap = computeSimulationSnapshot(nextTopo, freshFailed);
      setTimelineEvents(snap.events);
      setTimelineFrames(snap.frames);
      setActiveEventIndex(jumpToConverged ? Math.max(0, snap.frames.length - 1) : 0);
      setProtocolPacketProgress(0.5);
    },
    [selectedDeviceId, selectedLinkId, packetSrcId, packetDstId, spfRootRouterId]
  );

  // Initialize timeline on mount
  useEffect(() => {
    const snap = computeSimulationSnapshot(topology, failedLinkIds);
    setTimelineEvents(snap.events);
    setTimelineFrames(snap.frames);
    setActiveEventIndex(Math.max(0, snap.frames.length - 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Single coordinated requestAnimationFrame clock (pure updaters, no side effects inside setState)
  useEffect(() => {
    if (!isPlaying) {
      lastFrameTimeRef.current = null;
      return;
    }

    const tick = (now: number) => {
      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = now;
      }
      const dt = now - lastFrameTimeRef.current;
      lastFrameTimeRef.current = now;

      if (pendingPacket) {
        const duration = 1500 / playbackSpeed;
        const next = packetProgressRef.current + dt / duration;
        if (next >= 1) {
          packetProgressRef.current = 0;
          setPacketProgress(0);
          const res = pendingPacket.result;
          const completedFrame = pendingPacket.frame;
          const newEv: SimulationEvent = {
            id: `ev-pkt-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
            step: timelineEvents.length + 1,
            timestampMs: (timelineEvents[timelineEvents.length - 1]?.timestampMs || 0) + 150,
            phase: 'Data',
            packetType: 'ICMP/Data',
            sourceDeviceId: res.sourceDeviceId,
            targetDeviceId: res.targetDeviceId,
            title: res.delivered ? 'Packet Delivered' : 'Packet Dropped',
            detail: res.reason,
          };
          setTimelineEvents((prev) => [...prev, newEv]);
          setTimelineFrames((prev) => [
            ...prev,
            { ...completedFrame, stepIndex: prev.length },
          ]);
          setActiveEventIndex(timelineEvents.length);
          setLastPacketResult(res);
          setPendingPacket(null);
          setIsPlaying(false);
          return;
        }
        packetProgressRef.current = next;
        setPacketProgress(next);
      } else if (timelineEvents.length > 0) {
        const stepDuration = 850 / playbackSpeed;
        const next = protocolProgressRef.current + dt / stepDuration;
        if (next >= 1) {
          protocolProgressRef.current = 0;
          setProtocolPacketProgress(0);
          setActiveEventIndex((idx) => {
            if (idx >= timelineEvents.length - 1) {
              setIsPlaying(false);
              return idx;
            }
            return idx + 1;
          });
        } else {
          protocolProgressRef.current = next;
          setProtocolPacketProgress(next);
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastFrameTimeRef.current = null;
    };
  }, [isPlaying, pendingPacket, playbackSpeed, timelineEvents]);

  const activeFrame: ProtocolStateFrame | null =
    timelineFrames[activeEventIndex] || timelineFrames[timelineFrames.length - 1] || null;
  const activeEvent: SimulationEvent | null = timelineEvents[activeEventIndex] || null;
  const activeFailedLinkIds = useMemo(
    () => new Set(activeFrame ? activeFrame.failedLinkIds : failedLinkIds),
    [activeFrame, failedLinkIds]
  );

  const cancelInFlightPacket = () => {
    setPendingPacket(null);
    packetProgressRef.current = 0;
    setPacketProgress(0);
  };

  const handleTransmitPacket = (
    srcOverride?: string,
    dstOverride?: string,
    frameOverride?: ProtocolStateFrame
  ) => {
    const frameToUse = frameOverride || activeFrame;
    if (!frameToUse) return;
    const src = srcOverride || packetSrcId;
    const dst = dstOverride || packetDstId;
    const frameFailedSet = new Set(frameToUse.failedLinkIds);

    const result = simulatePacketTransmission(
      topology,
      frameToUse,
      src,
      dst,
      frameFailedSet,
      validationIssues
    );

    setLastPacketResult(null);
    setPendingPacket({ result, frame: frameToUse });
    packetProgressRef.current = 0.01;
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
    cancelInFlightPacket();
    setLastPacketResult(null);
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

  const guardDestructiveTopologyChange = (label: string, action: () => void) => {
    if (!hasUnsavedChanges) {
      action();
      return;
    }
    setPendingConfirm({ label, onConfirm: action });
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

    let workingEvents = timelineEvents;
    let workingFrames = timelineFrames;
    const isNominalChapter =
      chapter.actionKind === 'play-hello' ||
      chapter.actionKind === 'play-sync' ||
      chapter.actionKind === 'show-lsdb' ||
      chapter.actionKind === 'run-spf' ||
      chapter.actionKind === 'show-routing';

    if (isNominalChapter && failedLinkIds.size > 0) {
      const freshFailed = new Set<string>();
      setFailedLinkIds(freshFailed);
      const snap = computeSimulationSnapshot(topology, freshFailed);
      setTimelineEvents(snap.events);
      setTimelineFrames(snap.frames);
      workingEvents = snap.events;
      workingFrames = snap.frames;
    }

    switch (chapter.actionKind) {
      case 'reset-enterprise':
        guardDestructiveTopologyChange(
          'Load Enterprise Scenario (unsaved custom edits will be replaced)?',
          () => {
            applyProtocolTopologyChange(createEnterpriseTopology(), true, false);
            setHasUnsavedChanges(false);
          }
        );
        break;
      case 'focus-lan':
        if (targetRouterId) setSelectedDeviceId(targetRouterId);
        break;
      case 'play-hello': {
        cancelInFlightPacket();
        const helloIdx = workingEvents.findIndex((e) => e.phase === 'Discovery');
        setActiveEventIndex(helloIdx >= 0 ? helloIdx : 0);
        setProtocolPacketProgress(0);
        setIsPlaying(true);
        break;
      }
      case 'play-sync': {
        cancelInFlightPacket();
        const fullIdx = workingEvents.findIndex(
          (e) => e.phase === 'DatabaseSync' && e.packetType === 'LSAck'
        );
        setActiveEventIndex(fullIdx >= 0 ? fullIdx : Math.max(0, workingEvents.length - 1));
        setIsPlaying(false);
        break;
      }
      case 'show-lsdb': {
        cancelInFlightPacket();
        const lsdbIdx = workingEvents.findIndex((e) => e.phase === 'SPF');
        setActiveEventIndex(lsdbIdx >= 0 ? lsdbIdx : Math.max(0, workingEvents.length - 1));
        setInspectorTab('lsdb');
        break;
      }
      case 'run-spf': {
        cancelInFlightPacket();
        const spfIdx = workingEvents.findIndex((e) => e.phase === 'SPF');
        setActiveEventIndex(spfIdx >= 0 ? spfIdx : Math.max(0, workingEvents.length - 1));
        setInspectorTab('spf');
        setSpfStepIndex(0);
        break;
      }
      case 'show-routing': {
        cancelInFlightPacket();
        setActiveEventIndex(Math.max(0, workingFrames.length - 1));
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
        const convergedIdx = Math.max(0, workingFrames.length - 1);
        setActiveEventIndex(convergedIdx);
        if (src && dst && src !== dst) {
          handleTransmitPacket(src, dst, workingFrames[convergedIdx]);
        } else {
          showNotice('Need at least two distinct endpoints to transmit a packet.', true);
        }
        break;
      }
      case 'fail-it-fin': {
        const linkToFail =
          topology.links.find((l) => l.id === 'l-it-fin')?.id || backboneLinks[0]?.id;
        if (linkToFail && !failedLinkIds.has(linkToFail)) {
          handleToggleLinkFailure(linkToFail);
        } else if (linkToFail && failedLinkIds.has(linkToFail)) {
          showNotice('Backbone link is already down; inspect the failover routes or restore it in Simulation Lab.');
        } else if (!linkToFail) {
          showNotice('No backbone router link available to fail in this topology.', true);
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
      applyProtocolTopologyChange(nextTopo, true, true);
      setSelectedDeviceId(createdDeviceId);
      setSelectedLinkId(null);
      setPendingAddType(null);
      return;
    }
    setSelectedDeviceId(null);
    setSelectedLinkId(null);
  };

  const handleConnectDevices = (sourceId: string, targetId: string) => {
    if (sourceId === targetId) {
      showNotice('Cannot connect a device to itself.', true);
      setConnectSourceId(null);
      return;
    }
    const { topology: nextTopo, createdLinkId } = connectDevicesInTopology(
      topology,
      sourceId,
      targetId
    );
    setConnectSourceId(null);
    if (!createdLinkId) {
      showNotice('Those two devices are already connected.', true);
      return;
    }
    applyProtocolTopologyChange(nextTopo, true, true);
    setSelectedLinkId(createdLinkId);
    setSelectedDeviceId(null);
  };

  const handleUpdateDevice = (updated: Device) => {
    const prev = topology.devices.find((d) => d.id === updated.id);
    if (!prev) return;
    const protocolChanged =
      prev.routerId !== updated.routerId ||
      prev.ospfEnabled !== updated.ospfEnabled ||
      prev.defaultGateway !== updated.defaultGateway ||
      JSON.stringify(prev.interfaces) !== JSON.stringify(updated.interfaces);

    const nextTopo = {
      ...topology,
      devices: topology.devices.map((d) => (d.id === updated.id ? updated : d)),
    };

    if (protocolChanged) {
      applyProtocolTopologyChange(nextTopo, true, true);
      setSelectedDeviceId(updated.id);
    } else {
      // Cosmetic edit (name, department metadata): preserve simulation history & failed links
      setTopology(nextTopo);
      setHasUnsavedChanges(true);
    }
  };

  const handleSaveLocal = () => {
    const res = saveTopologyToStorage(topology);
    if (res.ok) {
      setHasUnsavedChanges(false);
      showNotice('Saved to LocalStorage');
    } else {
      showNotice(`Save failed: ${res.error}`, true);
    }
  };

  const handleLoadLocal = () => {
    guardDestructiveTopologyChange(
      'Load saved topology (unsaved changes will be replaced)?',
      () => {
        const res = loadTopologyFromStorage();
        if (res.ok) {
          applyProtocolTopologyChange(res.topology, true, false);
          setHasUnsavedChanges(false);
          showNotice('Loaded saved topology');
        } else {
          showNotice(res.error, true);
        }
      }
    );
  };

  const handleResetEnterprise = () => {
    guardDestructiveTopologyChange(
      'Reset to Enterprise Template (unsaved changes will be replaced)?',
      () => {
        applyProtocolTopologyChange(createEnterpriseTopology(), true, false);
        setHasUnsavedChanges(false);
        setSelectedDeviceId('r-hr');
        setSelectedLinkId(null);
        setSpfRootRouterId('r-hr');
        showNotice('Reset to Enterprise Template');
      }
    );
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
            {blockingErrorCount > 0
              ? `${blockingErrorCount} Config Error${blockingErrorCount > 1 ? 's' : ''}`
              : 'OSPF Area 0 Ready'}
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
            setHasUnsavedChanges(true);
          }}
          onLoadEmptyTopology={() => {
            guardDestructiveTopologyChange(
              'Start Blank Topology (unsaved changes will be replaced)?',
              () => {
                applyProtocolTopologyChange(
                  {
                    id: `custom-${Date.now()}`,
                    name: 'Custom OSPF Topology',
                    departments: [
                      { id: 'core', name: 'Core', subnet: '10.10.1.0/24', color: '#2563eb' },
                    ],
                    devices: [],
                    links: [],
                  },
                  false,
                  false
                );
                setHasUnsavedChanges(false);
              }
            );
          }}
          packetSrcId={packetSrcId}
          packetDstId={packetDstId}
          onChangePacketSrc={setPacketSrcId}
          onChangePacketDst={setPacketDstId}
          onTransmitPacket={() => handleTransmitPacket()}
          lastPacketResult={lastPacketResult}
          failedLinkIds={activeFailedLinkIds}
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
              <span className={`pill ${statusNotice.isError ? 'err' : 'ok'}`}>
                {statusNotice.text}
              </span>
            </div>
          )}
          {pendingPacket && (
            <div style={{ position: 'absolute', top: 42, left: 10, zIndex: 10 }}>
              <span className="pill warn">
                {isPlaying ? 'Packet In Transit...' : 'Packet Paused'}
              </span>
            </div>
          )}
          {pendingConfirm && (
            <div
              style={{
                position: 'absolute',
                top: 44,
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 15,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 10px',
                background: 'var(--panel)',
                border: '1px solid var(--amber)',
                borderRadius: 'var(--radius)',
                fontSize: 11,
              }}
            >
              <span>{pendingConfirm.label}</span>
              <button
                className="primary"
                onClick={() => {
                  const fn = pendingConfirm.onConfirm;
                  setPendingConfirm(null);
                  fn();
                }}
              >
                Confirm
              </button>
              <button onClick={() => setPendingConfirm(null)}>Cancel</button>
            </div>
          )}
          <TopologyCanvas
            topology={topology}
            mode={mode}
            theme={theme}
            selectedDeviceId={selectedDeviceId}
            selectedLinkId={selectedLinkId}
            connectSourceId={connectSourceId}
            isConnectMode={isConnectMode}
            activeFailedLinkIds={activeFailedLinkIds}
            events={timelineEvents}
            activeEventIndex={activeEventIndex}
            activeEvent={activeEvent}
            protocolPacketProgress={protocolPacketProgress}
            activePacket={pendingPacket?.result || lastPacketResult}
            packetProgress={packetProgress}
            spfTreeEdges={spfTreeEdges}
            isPlaying={isPlaying}
            playbackSpeed={playbackSpeed}
            onSelectEvent={(idx) => {
              setIsPlaying(false);
              cancelInFlightPacket();
              setProtocolPacketProgress(0.5);
              setActiveEventIndex(idx);
            }}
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
              } else {
                setInspectorTab('overview');
              }
            }}
            onSelectLink={(id) => {
              setSelectedLinkId(id);
              setSelectedDeviceId(null);
              setInspectorTab('overview');
            }}
            onMoveDevice={(id, x, y) => {
              // Cosmetic coordinate update: preserve simulation history & failed links
              setTopology((prev) => ({
                ...prev,
                devices: prev.devices.map((d) => (d.id === id ? { ...d, x, y } : d)),
              }));
              setHasUnsavedChanges(true);
            }}
            onConnectDevices={handleConnectDevices}
            onCancelConnectOrAdd={() => {
              setIsConnectMode(false);
              setConnectSourceId(null);
              setPendingAddType(null);
            }}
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
          failedLinkIds={activeFailedLinkIds}
          lastPacketResult={lastPacketResult}
          onUpdateDevice={handleUpdateDevice}
          onDeleteDevice={(deviceId) => {
            const nextTopo = deleteDeviceFromTopology(topology, deviceId);
            applyProtocolTopologyChange(nextTopo, true, true);
          }}
          onUpdateLink={(updated) => {
            const nextTopo = {
              ...topology,
              links: topology.links.map((l) => (l.id === updated.id ? updated : l)),
            };
            applyProtocolTopologyChange(nextTopo, true, true);
            setSelectedLinkId(updated.id);
          }}
          onDeleteLink={(linkId) => {
            const nextTopo = deleteLinkFromTopology(topology, linkId);
            applyProtocolTopologyChange(nextTopo, true, true);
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
          onTogglePlay={() => {
            if (!isPlaying && !pendingPacket && activeEventIndex >= timelineEvents.length - 1) {
              setActiveEventIndex(0);
              setProtocolPacketProgress(0);
            }
            setIsPlaying((p) => !p);
          }}
          onStepForward={() => {
            setIsPlaying(false);
            cancelInFlightPacket();
            setProtocolPacketProgress(0.5);
            setActiveEventIndex((i) => Math.min(timelineEvents.length - 1, i + 1));
          }}
          onStepBack={() => {
            setIsPlaying(false);
            cancelInFlightPacket();
            setProtocolPacketProgress(0.5);
            setActiveEventIndex((i) => Math.max(0, i - 1));
          }}
          onReset={() => {
            setIsPlaying(false);
            cancelInFlightPacket();
            setLastPacketResult(null);
            setProtocolPacketProgress(0.5);
            setActiveEventIndex(0);
          }}
          onChangeSpeed={setPlaybackSpeed}
          onSelectEventIndex={(idx) => {
            setIsPlaying(false);
            cancelInFlightPacket();
            setProtocolPacketProgress(0.5);
            setActiveEventIndex(idx);
          }}
        />
      </main>
    </div>
  );
}
