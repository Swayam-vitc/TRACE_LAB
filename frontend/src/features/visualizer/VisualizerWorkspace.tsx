import { useState, useEffect, useCallback, useRef } from 'react';
import { FilePlus } from 'lucide-react';
import type { Language } from '../../types/trace';
import type { Project, SaveStatus, WorkspaceNode } from '../../types/workspace';
import { useAuth } from '../auth/AuthContext';
import { useLiveRunner } from '../../hooks/useLiveRunner';
import {
  cacheOfflineFileEdit,
  createFolder,
  createFile,
  createProject,
  deleteWorkspaceNode,
  ensureDefaultProject,
  fetchFileContent,
  getOfflineFileEdit,
  listProjectNodes,
  listProjects,
  loadLocalSessionState,
  saveFileContent,
  saveLocalSessionState,
} from '../../lib/supabase/workspace';
import { VISUALIZER_TEMPLATES } from './templates';
import { buildDeterministicStepExplanation } from './stepExplainer';
import { CodeEditorPanel } from './CodeEditorPanel';
import { IntegratedTerminalPanel } from './IntegratedTerminalPanel';
import { ExecutionTimeline } from './ExecutionTimeline';
import { VariableStatePanel } from './VariableStatePanel';
import { ArrayVisualizer } from './ArrayVisualizer';
import { CallStackPanel } from './CallStackPanel';
import { ConsolePanel } from './ConsolePanel';
import { FileExplorerSidebar } from '../workspace/FileExplorerSidebar';
import { NewFileModal } from '../workspace/NewFileModal';

interface VisualizerWorkspaceProps {
  language: Language;
  onLanguageSync?: (lang: Language) => void;
}

export function VisualizerWorkspace({ language, onLanguageSync }: VisualizerWorkspaceProps) {
  const { user } = useAuth();
  const runner = useLiveRunner();

  // Workspace & file state
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [nodes, setNodes] = useState<WorkspaceNode[]>([]);
  const [openFileIds, setOpenFileIds] = useState<string[]>([]);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [contentsByFile, setContentsByFile] = useState<Record<string, string>>({});
  const [revisionsByFile, setRevisionsByFile] = useState<Record<string, number>>({});
  const [cursorByFile, setCursorByFile] = useState<Record<string, { lineNumber: number; column: number }>>({});
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(true);

  // UI state
  const [explorerCollapsed, setExplorerCollapsed] = useState(false);
  const [newFileModalOpen, setNewFileModalOpen] = useState(false);
  const [newFileParentId, setNewFileParentId] = useState<string | null>(null);
  const [pasteInputByFile, setPasteInputByFile] = useState<Record<string, string>>({});
  const [speedMs, setSpeedMs] = useState<number>(650);
  const [jumpTrigger, setJumpTrigger] = useState(0);
  const [splitPct, setSplitPct] = useState<number>(54);

  const draggingRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const autosaveTimerRef = useRef<number | null>(null);

  const activeFile = nodes.find((n) => n.id === activeFileId && n.node_type === 'file') ?? null;
  const openFiles = openFileIds
    .map((id) => nodes.find((n) => n.id === id && n.node_type === 'file'))
    .filter((n): n is WorkspaceNode => Boolean(n));

  const activeLanguage: Language = activeFile?.language ?? language;
  const activeCode = activeFile ? contentsByFile[activeFile.id] ?? '' : '';

  const loadFileIntoMemory = useCallback(async (fileId: string) => {
    const offline = getOfflineFileEdit(fileId);
    try {
      const rec = await fetchFileContent(fileId);
      if (offline && offline.baseRevision >= rec.revision) {
        setContentsByFile((prev) => ({ ...prev, [fileId]: offline.content }));
        setRevisionsByFile((prev) => ({ ...prev, [fileId]: rec.revision }));
        setSaveStatus('offline');
      } else {
        setContentsByFile((prev) => ({ ...prev, [fileId]: rec.content }));
        setRevisionsByFile((prev) => ({ ...prev, [fileId]: rec.revision }));
        setSaveStatus('saved');
      }
    } catch {
      if (offline) {
        setContentsByFile((prev) => ({ ...prev, [fileId]: offline.content }));
        setRevisionsByFile((prev) => ({ ...prev, [fileId]: offline.baseRevision }));
        setSaveStatus('offline');
      }
    }
  }, []);

  // Load initial project + restore session on login/mount
  useEffect(() => {
    if (!user) return;
    let mounted = true;
    setWorkspaceLoading(true);

    (async () => {
      try {
        const defaultC = VISUALIZER_TEMPLATES.c[1].code; // Input/output example
        const defaultPy = VISUALIZER_TEMPLATES.python[1].code;
        const tree = await ensureDefaultProject(user.id, defaultC, defaultPy);
        const allProjects = await listProjects(user.id);
        if (!mounted) return;

        const restored = loadLocalSessionState(user.id);
        let targetProject = tree.project;
        let targetNodes = tree.nodes;

        if (restored && allProjects.some((p) => p.id === restored.projectId)) {
          const foundProj = allProjects.find((p) => p.id === restored.projectId)!;
          if (foundProj.id !== tree.project.id) {
            targetProject = foundProj;
            targetNodes = await listProjectNodes(foundProj.id);
          }
        }

        if (!mounted) return;
        setProjects(allProjects);
        setActiveProject(targetProject);
        setNodes(targetNodes);

        const fileNodes = targetNodes.filter((n) => n.node_type === 'file');
        const restoredOpen = (restored?.openFileIds ?? []).filter((id) =>
          fileNodes.some((f) => f.id === id)
        );
        const initialActive =
          restored?.activeFileId && fileNodes.some((f) => f.id === restored.activeFileId)
            ? restored.activeFileId
            : fileNodes.find((f) => f.language === language)?.id ?? fileNodes[0]?.id ?? null;

        const initialOpenList =
          restoredOpen.length > 0
            ? restoredOpen
            : initialActive
              ? [initialActive]
              : [];

        setOpenFileIds(initialOpenList);
        setActiveFileId(initialActive);
        if (restored?.cursorByFile) setCursorByFile(restored.cursorByFile);

        if (initialActive) {
          await loadFileIntoMemory(initialActive);
          const f = fileNodes.find((x) => x.id === initialActive);
          if (f?.language && f.language !== language) {
            onLanguageSync?.(f.language);
          }
        }
      } finally {
        if (mounted) setWorkspaceLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [user]);

  // Persist local session state whenever active project/file/tabs change
  useEffect(() => {
    if (!user || !activeProject || !activeFileId) return;
    saveLocalSessionState(user.id, {
      projectId: activeProject.id,
      activeFileId,
      openFileIds,
      cursorByFile,
    });
  }, [user, activeProject, activeFileId, openFileIds, cursorByFile]);

  // Respond to top segmented language switch without erasing any code
  useEffect(() => {
    if (workspaceLoading || nodes.length === 0) return;
    if (activeFile?.language === language) return;

    const matchingOpen = openFiles.find((f) => f.language === language);
    const matchingAny = nodes.find((n) => n.node_type === 'file' && n.language === language);
    const target = matchingOpen ?? matchingAny;
    if (!target) return;

    if (runner.isRunning) {
      if (!window.confirm('A program is currently running. Stop it and switch files?')) {
        return;
      }
      runner.cancelRun();
    }

    setActiveFileId(target.id);
    if (!openFileIds.includes(target.id)) {
      setOpenFileIds((prev) => [...prev, target.id]);
    }
    if (contentsByFile[target.id] === undefined) {
      void loadFileIntoMemory(target.id);
    }
  }, [language]);

  // Playback timer for stepping through recorded trace
  useEffect(() => {
    if (!runner.isPlaying || runner.steps.length === 0) return;
    if (runner.currentStep >= runner.steps.length - 1) {
      runner.setIsPlaying(false);
      return;
    }
    const timer = window.setInterval(() => {
      runner.nextStep();
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [runner.isPlaying, runner.currentStep, runner.steps.length, speedMs]);

  // Resizable split pane drag handlers
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!draggingRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const pct = ((e.clientX - rect.left) / rect.width) * 100;
      setSplitPct(Math.max(34, Math.min(68, pct)));
    };
    const onUp = () => {
      draggingRef.current = false;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  const persistFileNow = useCallback(
    async (fileId: string, content: string) => {
      const expectedRev = revisionsByFile[fileId] ?? 1;
      setSaveStatus('saving');
      setSaveError(null);
      try {
        const updated = await saveFileContent(fileId, content, expectedRev);
        setRevisionsByFile((prev) => ({ ...prev, [fileId]: updated.revision }));
        setSaveStatus('saved');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Save failed';
        cacheOfflineFileEdit(fileId, content, expectedRev);
        if (!navigator.onLine || msg.toLowerCase().includes('fetch')) {
          setSaveStatus('offline');
        } else {
          setSaveStatus('error');
          setSaveError(msg);
        }
      }
    },
    [revisionsByFile]
  );

  const handleCodeChange = useCallback(
    (nextCode: string) => {
      if (!activeFile) return;
      const fid = activeFile.id;
      setContentsByFile((prev) => ({ ...prev, [fid]: nextCode }));
      cacheOfflineFileEdit(fid, nextCode, revisionsByFile[fid] ?? 1);

      if (autosaveTimerRef.current) {
        window.clearTimeout(autosaveTimerRef.current);
      }
      setSaveStatus('saving');
      autosaveTimerRef.current = window.setTimeout(() => {
        void persistFileNow(fid, nextCode);
      }, 850);
    },
    [activeFile, revisionsByFile, persistFileNow]
  );

  const handleManualSave = useCallback(() => {
    if (!activeFile) return;
    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
    }
    void persistFileNow(activeFile.id, contentsByFile[activeFile.id] ?? '');
  }, [activeFile, contentsByFile, persistFileNow]);

  const handleSelectFile = useCallback(
    async (fileId: string) => {
      if (fileId === activeFileId) return;
      if (runner.isRunning) {
        if (!window.confirm('A program is currently running. Stop it and switch files?')) {
          return;
        }
        runner.cancelRun();
      }

      setActiveFileId(fileId);
      if (!openFileIds.includes(fileId)) {
        setOpenFileIds((prev) => [...prev, fileId]);
      }
      const target = nodes.find((n) => n.id === fileId);
      if (target?.language) {
        onLanguageSync?.(target.language);
      }
      if (contentsByFile[fileId] === undefined) {
        await loadFileIntoMemory(fileId);
      }
    },
    [activeFileId, runner, openFileIds, nodes, contentsByFile, loadFileIntoMemory, onLanguageSync]
  );

  const handleCloseTab = (fileId: string) => {
    const remaining = openFileIds.filter((id) => id !== fileId);
    setOpenFileIds(remaining);
    if (activeFileId === fileId) {
      const nextId = remaining[remaining.length - 1] ?? null;
      setActiveFileId(nextId);
      if (nextId) {
        const target = nodes.find((n) => n.id === nextId);
        if (target?.language) onLanguageSync?.(target.language);
      }
    }
  };

  const handleCreateFile = async (params: {
    fullName: string;
    language: Language;
    parentId: string | null;
    initialContent: string;
  }) => {
    if (!activeProject) return;
    const created = await createFile(
      activeProject.id,
      params.parentId,
      params.fullName,
      params.language,
      params.initialContent
    );
    setNodes((prev) => [...prev, created]);
    setContentsByFile((prev) => ({ ...prev, [created.id]: params.initialContent }));
    setRevisionsByFile((prev) => ({ ...prev, [created.id]: 1 }));
    setOpenFileIds((prev) => [...prev, created.id]);
    setActiveFileId(created.id);
    setSaveStatus('saved');
    onLanguageSync?.(params.language);
  };

  const handleCreateFolder = async (parentId: string | null, name: string) => {
    if (!activeProject) return;
    const created = await createFolder(activeProject.id, parentId, name);
    setNodes((prev) => [...prev, created]);
  };

  const handleCreateProject = async (name: string) => {
    if (!user) return;
    const proj = await createProject(user.id, name);
    setProjects((prev) => [...prev, proj]);
    setActiveProject(proj);
    setNodes([]);
    setOpenFileIds([]);
    setActiveFileId(null);
  };

  const handleSelectProject = async (projectId: string) => {
    const proj = projects.find((p) => p.id === projectId);
    if (!proj) return;
    if (runner.isRunning) {
      if (!window.confirm('A program is currently running. Stop it and switch projects?')) {
        return;
      }
      runner.cancelRun();
    }
    setActiveProject(proj);
    const projNodes = await listProjectNodes(proj.id);
    setNodes(projNodes);
    const firstFile = projNodes.find((n) => n.node_type === 'file') ?? null;
    setOpenFileIds(firstFile ? [firstFile.id] : []);
    setActiveFileId(firstFile?.id ?? null);
    if (firstFile) {
      await loadFileIntoMemory(firstFile.id);
      if (firstFile.language) onLanguageSync?.(firstFile.language);
    }
  };

  const handleDeleteNode = async (nodeId: string) => {
    await deleteWorkspaceNode(nodeId);
    const removedIds = new Set<string>([nodeId]);
    // Also collect children if folder
    let added = true;
    while (added) {
      added = false;
      for (const n of nodes) {
        if (n.parent_id && removedIds.has(n.parent_id) && !removedIds.has(n.id)) {
          removedIds.add(n.id);
          added = true;
        }
      }
    }
    setNodes((prev) => prev.filter((n) => !removedIds.has(n.id)));
    const remainingOpen = openFileIds.filter((id) => !removedIds.has(id));
    setOpenFileIds(remainingOpen);
    if (activeFileId && removedIds.has(activeFileId)) {
      setActiveFileId(remainingOpen[0] ?? null);
    }
  };

  const buildProjectFilesMap = async (): Promise<Record<string, string>> => {
    const map: Record<string, string> = {};
    const sameLangOrHeader = nodes.filter(
      (n) =>
        n.node_type === 'file' &&
        n.id !== activeFile?.id &&
        (n.language === activeLanguage || n.name.endsWith('.h'))
    );
    for (const f of sameLangOrHeader) {
      if (contentsByFile[f.id] !== undefined) {
        map[f.name] = contentsByFile[f.id];
      } else {
        try {
          const rec = await fetchFileContent(f.id);
          map[f.name] = rec.content;
        } catch {
          // ignore
        }
      }
    }
    return map;
  };

  const handleRun = useCallback(
    async (withSavedInput = false) => {
      if (!activeFile) return;
      const projectFiles = await buildProjectFilesMap();
      const savedStdin = withSavedInput ? pasteInputByFile[activeFile.id] ?? '' : undefined;

      runner.startRun({
        language: activeLanguage,
        fileId: activeFile.id,
        entryName: activeFile.name,
        code: activeCode,
        projectFiles,
        initialStdin: savedStdin,
      });
    },
    [activeFile, activeLanguage, activeCode, pasteInputByFile, runner]
  );

  const currentStepObj = runner.steps[runner.currentStep];
  const prevStepObj = runner.currentStep > 0 ? runner.steps[runner.currentStep - 1] : undefined;
  const explanation = buildDeterministicStepExplanation(currentStepObj, prevStepObj);

  const folders = nodes.filter((n) => n.node_type === 'folder');
  const hasFilesForRequestedLang = nodes.some((n) => n.node_type === 'file' && n.language === language);

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        height: 'calc(100vh - 54px)',
        minHeight: 540,
        width: '100%',
        overflow: 'hidden',
      }}
    >
      {/* Persistent File Explorer */}
      <FileExplorerSidebar
        projects={projects}
        activeProject={activeProject}
        nodes={nodes}
        activeFileId={activeFileId}
        collapsed={explorerCollapsed}
        onToggleCollapse={() => setExplorerCollapsed((c) => !c)}
        onSelectProject={handleSelectProject}
        onCreateProject={handleCreateProject}
        onSelectFile={handleSelectFile}
        onOpenNewFile={(parentId) => {
          setNewFileParentId(parentId);
          setNewFileModalOpen(true);
        }}
        onCreateFolder={handleCreateFolder}
        onDeleteNode={handleDeleteNode}
      />

      {/* Main Split Workspace */}
      <div
        ref={containerRef}
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'row',
          padding: 10,
          gap: 0,
          minWidth: 0,
          height: '100%',
        }}
      >
        {/* Center Pane: Code Editor + Integrated Terminal */}
        <div
          style={{
            flex: `0 0 ${splitPct}%`,
            minWidth: 320,
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            paddingRight: 6,
            minHeight: 0,
          }}
        >
          {!hasFilesForRequestedLang && !workspaceLoading && (
            <div
              style={{
                padding: '8px 12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--accent-soft)',
                border: '1px solid var(--accent)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                fontSize: 12.5,
              }}
            >
              <span>
                No {language === 'c' ? 'C' : 'Python'} files in this project yet.
              </span>
              <button
                type="button"
                onClick={() => {
                  setNewFileParentId(null);
                  setNewFileModalOpen(true);
                }}
                style={{
                  height: 26,
                  padding: '0 10px',
                  borderRadius: 4,
                  border: 'none',
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-text)',
                  fontSize: 12,
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  cursor: 'pointer',
                }}
              >
                <FilePlus size={12} />
                <span>Create a new {language === 'c' ? 'C' : 'Python'} file</span>
              </button>
            </div>
          )}

          <CodeEditorPanel
            language={activeLanguage}
            openFiles={openFiles}
            activeFile={activeFile}
            code={activeCode}
            saveStatus={saveStatus}
            saveError={saveError}
            onSelectFile={handleSelectFile}
            onCloseTab={handleCloseTab}
            onOpenNewFile={() => {
              setNewFileParentId(null);
              setNewFileModalOpen(true);
            }}
            onChange={handleCodeChange}
            onSave={handleManualSave}
            onSaveAs={() => {
              setNewFileParentId(activeFile?.parent_id ?? null);
              setNewFileModalOpen(true);
            }}
            onRun={() => void handleRun(false)}
            isRunning={runner.isRunning}
            activeLine={currentStepObj?.line}
            diagnostics={runner.diagnostics}
            jumpToErrorTrigger={jumpTrigger}
            initialCursor={activeFile ? cursorByFile[activeFile.id] : undefined}
            onCursorChange={(pos) => {
              if (!activeFile) return;
              setCursorByFile((prev) => ({ ...prev, [activeFile.id]: pos }));
            }}
          />

          <IntegratedTerminalPanel
            status={runner.status}
            entries={runner.terminalEntries}
            pendingInput={runner.pendingInput}
            onSubmitInput={runner.submitStdin}
            onCancel={runner.cancelRun}
            onClear={runner.clearTerminal}
            pasteInput={activeFile ? pasteInputByFile[activeFile.id] ?? '' : ''}
            onPasteInputChange={(val) => {
              if (!activeFile) return;
              setPasteInputByFile((prev) => ({ ...prev, [activeFile.id]: val }));
            }}
            onRunWithSavedInput={() => void handleRun(true)}
          />
        </div>

        {/* Draggable Divider */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize editor and visualization panes"
          onMouseDown={() => {
            draggingRef.current = true;
          }}
          style={{
            width: 8,
            cursor: 'col-resize',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: 2,
              height: '100%',
              borderRadius: 99,
              backgroundColor: 'var(--border-subtle)',
            }}
          />
        </div>

        {/* Right Pane: Timeline, Step Explanation, Variables, Call Stack, Arrays, Diagnostics */}
        <div
          style={{
            flex: 1,
            minWidth: 300,
            height: '100%',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            paddingLeft: 6,
          }}
        >
          <ExecutionTimeline
            steps={runner.steps}
            currentStep={runner.currentStep}
            isPlaying={runner.isPlaying}
            speedMs={speedMs}
            onSpeedChange={setSpeedMs}
            onPrev={runner.prevStep}
            onNext={runner.nextStep}
            onTogglePlay={() => {
              if (!runner.isPlaying && runner.steps.length > 0 && runner.currentStep >= runner.steps.length - 1) {
                runner.restart();
                runner.setIsPlaying(true);
              } else {
                runner.setIsPlaying(!runner.isPlaying);
              }
            }}
            onRestart={runner.restart}
            onGoToStep={runner.goToStep}
          />

          <div
            aria-live="polite"
            style={{
              padding: '9px 12px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              fontSize: 13,
              color: 'var(--text-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <span>{explanation}</span>
            {currentStepObj?.line && (
              <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)', flexShrink: 0 }}>
                L{currentStepObj.line}
              </span>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
            <VariableStatePanel currentStep={currentStepObj} previousStep={prevStepObj} />
            <CallStackPanel currentStep={currentStepObj} />
          </div>

          <ArrayVisualizer currentStep={currentStepObj} previousStep={prevStepObj} />

          <ConsolePanel
            status={runner.status}
            diagnostics={runner.diagnostics}
            exitCode={runner.exitCode}
            onJumpToError={() => setJumpTrigger((n) => n + 1)}
          />
        </div>
      </div>

      {/* New File Modal */}
      <NewFileModal
        open={newFileModalOpen}
        defaultLanguage={language}
        defaultParentId={newFileParentId}
        folders={folders}
        existingNodes={nodes}
        onClose={() => setNewFileModalOpen(false)}
        onCreate={handleCreateFile}
      />
    </div>
  );
}
