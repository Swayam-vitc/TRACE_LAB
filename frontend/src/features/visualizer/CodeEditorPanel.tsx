import { useEffect, useRef, useState } from 'react';
import Editor, { type OnMount } from '@monaco-editor/react';
import type * as Monaco from 'monaco-editor';
import {
  Play,
  Save,
  Search,
  WrapText,
  Sparkles,
  Minus,
  Plus,
  Loader2,
  FilePlus,
  X,
  Check,
  AlertCircle,
  CloudOff,
} from 'lucide-react';
import type { Language } from '../../types/trace';
import type { SaveStatus, WorkspaceNode } from '../../types/workspace';
import { useTheme } from '../../app/ThemeContext';
import type { DiagnosticItem } from '../../hooks/useLiveRunner';

interface CodeEditorPanelProps {
  language: Language;
  openFiles: WorkspaceNode[];
  activeFile: WorkspaceNode | null;
  code: string;
  saveStatus: SaveStatus;
  saveError?: string | null;
  onSelectFile: (fileId: string) => void;
  onCloseTab: (fileId: string) => void;
  onOpenNewFile: () => void;
  onChange: (code: string) => void;
  onSave: () => void;
  onSaveAs: () => void;
  onRun: () => void;
  isRunning: boolean;
  activeLine?: number;
  diagnostics: DiagnosticItem[];
  jumpToErrorTrigger: number;
  initialCursor?: { lineNumber: number; column: number };
  onCursorChange?: (pos: { lineNumber: number; column: number }) => void;
}

export function CodeEditorPanel({
  language,
  openFiles,
  activeFile,
  code,
  saveStatus,
  saveError,
  onSelectFile,
  onCloseTab,
  onOpenNewFile,
  onChange,
  onSave,
  onSaveAs,
  onRun,
  isRunning,
  activeLine,
  diagnostics,
  jumpToErrorTrigger,
  initialCursor,
  onCursorChange,
}: CodeEditorPanelProps) {
  const { theme } = useTheme();
  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof Monaco | null>(null);
  const decorationsRef = useRef<string[]>([]);
  const editorContainerRef = useRef<HTMLDivElement>(null);

  const [fontSize, setFontSize] = useState<number>(13.5);
  const [wordWrap, setWordWrap] = useState<'off' | 'on'>('off');

  // Keep latest callbacks in refs for Monaco keyboard shortcuts
  const onRunRef = useRef(onRun);
  const onSaveRef = useRef(onSave);
  const onSaveAsRef = useRef(onSaveAs);
  useEffect(() => {
    onRunRef.current = onRun;
    onSaveRef.current = onSave;
    onSaveAsRef.current = onSaveAs;
  }, [onRun, onSave, onSaveAs]);

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      onRunRef.current();
    });
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      onSaveRef.current();
    });
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyS, () => {
      onSaveAsRef.current();
    });

    editor.onDidChangeCursorPosition((e) => {
      onCursorChange?.({ lineNumber: e.position.lineNumber, column: e.position.column });
    });

    if (initialCursor) {
      editor.setPosition(initialCursor);
      editor.revealPositionInCenterIfOutsideViewport(initialCursor);
    }

    editor.layout();
  };

  useEffect(() => {
    const el = editorContainerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      editorRef.current?.layout();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      editorRef.current?.layout();
      if (initialCursor && editorRef.current) {
        editorRef.current.setPosition(initialCursor);
      }
    });
    return () => window.cancelAnimationFrame(id);
  }, [language, activeFile?.id]);

  // Active line & error line decorations
  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    const newDecorations: Monaco.editor.IModelDeltaDecoration[] = [];

    if (activeLine && activeLine > 0) {
      newDecorations.push({
        range: new monaco.Range(activeLine, 1, activeLine, 1),
        options: {
          isWholeLine: true,
          className: 'tracelab-active-line',
          glyphMarginClassName: 'tracelab-active-glyph',
        },
      });
      editor.revealLineInCenterIfOutsideViewport(activeLine);
    }

    const firstErr = diagnostics.find((d) => d.severity === 'error' && d.line);
    if (firstErr?.line && firstErr.line > 0) {
      newDecorations.push({
        range: new monaco.Range(firstErr.line, 1, firstErr.line, 1),
        options: {
          isWholeLine: true,
          className: 'tracelab-error-line',
        },
      });
    }

    decorationsRef.current = editor.deltaDecorations(decorationsRef.current, newDecorations);
  }, [activeLine, diagnostics]);

  // Monaco diagnostic markers
  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;
    const model = editor.getModel();
    if (!model) return;

    const markers: Monaco.editor.IMarkerData[] = diagnostics
      .filter((d) => typeof d.line === 'number' && d.line > 0)
      .map((d) => {
        const line = Math.min(d.line!, model.getLineCount());
        const lineLen = model.getLineMaxColumn(line);
        return {
          startLineNumber: line,
          startColumn: d.column || 1,
          endLineNumber: line,
          endColumn: lineLen,
          message: d.message,
          severity:
            d.severity === 'warning' ? monaco.MarkerSeverity.Warning : monaco.MarkerSeverity.Error,
        };
      });

    monaco.editor.setModelMarkers(model, 'tracelab', markers);
  }, [diagnostics]);

  // Jump to first error line
  useEffect(() => {
    const firstErr = diagnostics.find((d) => d.severity === 'error' && d.line);
    if (!jumpToErrorTrigger || !firstErr?.line || !editorRef.current) return;
    editorRef.current.revealLineInCenter(firstErr.line);
    editorRef.current.setPosition({ lineNumber: firstErr.line, column: firstErr.column || 1 });
    editorRef.current.focus();
  }, [jumpToErrorTrigger, diagnostics]);

  const renderSaveBadge = () => {
    if (saveStatus === 'saving') {
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, color: 'var(--text-muted)' }}>
          <Loader2 size={11} />
          <span>Saving…</span>
        </span>
      );
    }
    if (saveStatus === 'saved') {
      return (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, color: 'var(--success)' }}>
          <Check size={12} />
          <span>Saved</span>
        </span>
      );
    }
    if (saveStatus === 'offline') {
      return (
        <span
          title="Changes cached locally; will sync when online"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, color: 'var(--warning)' }}
        >
          <CloudOff size={12} />
          <span>Offline/local changes</span>
        </span>
      );
    }
    if (saveStatus === 'error') {
      return (
        <span
          title={saveError || 'Save failed'}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, color: 'var(--error)' }}
        >
          <AlertCircle size={12} />
          <span>Save failed</span>
        </span>
      );
    }
    return null;
  };

  return (
    <section
      aria-label="Code editor"
      style={{
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-md)',
        overflow: 'hidden',
        minHeight: 0,
        flex: 1,
      }}
    >
      {/* Open File Tabs */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          padding: '6px 8px 0',
          borderBottom: '1px solid var(--border-subtle)',
          backgroundColor: 'var(--bg-subtle)',
          overflowX: 'auto',
        }}
      >
        {openFiles.map((file) => {
          const isActive = activeFile?.id === file.id;
          return (
            <div
              key={file.id}
              onClick={() => onSelectFile(file.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '5px 10px',
                borderTopLeftRadius: 6,
                borderTopRightRadius: 6,
                border: '1px solid',
                borderColor: isActive ? 'var(--border-subtle)' : 'transparent',
                borderBottomColor: isActive ? 'var(--bg-surface)' : 'transparent',
                backgroundColor: isActive ? 'var(--bg-surface)' : 'transparent',
                marginBottom: -1,
                fontSize: 12.5,
                fontWeight: isActive ? 600 : 500,
                color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              <span className="mono">{file.name}</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCloseTab(file.id);
                }}
                aria-label={`Close tab ${file.name}`}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 1,
                  color: 'var(--text-muted)',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                }}
              >
                <X size={12} />
              </button>
            </div>
          );
        })}

        <button
          type="button"
          onClick={onOpenNewFile}
          title="Create new C or Python file"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: '4px 9px',
            marginLeft: 4,
            marginBottom: 4,
            borderRadius: 'var(--radius-sm)',
            border: '1px dashed var(--border-strong)',
            backgroundColor: 'transparent',
            color: 'var(--text-secondary)',
            fontSize: 12,
            fontWeight: 500,
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          <FilePlus size={13} />
          <span>New File</span>
        </button>
      </div>

      {/* Editor Toolbar */}
      <div
        style={{
          padding: '7px 12px',
          borderBottom: '1px solid var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {activeFile && (
            <>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  padding: '2px 7px',
                  borderRadius: 4,
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-secondary)',
                  textTransform: 'uppercase',
                }}
              >
                {language === 'c' ? 'C Entry' : 'Python Entry'}
              </span>
              {renderSaveBadge()}
            </>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            onClick={onSave}
            disabled={!activeFile}
            title="Save (Ctrl/Cmd + S)"
            style={{
              height: 29,
              padding: '0 9px',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-secondary)',
              fontSize: 12,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              cursor: activeFile ? 'pointer' : 'not-allowed',
            }}
          >
            <Save size={12} />
            <span>Save</span>
          </button>

          <button
            type="button"
            onClick={() => editorRef.current?.getAction('actions.find')?.run()}
            title="Find (Ctrl/Cmd + F)"
            aria-label="Find in editor"
            style={{
              height: 29,
              width: 29,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-secondary)',
              cursor: 'pointer',
            }}
          >
            <Search size={13} />
          </button>

          <button
            type="button"
            onClick={() => setWordWrap((w) => (w === 'off' ? 'on' : 'off'))}
            title="Toggle word wrap"
            aria-label="Toggle word wrap"
            aria-pressed={wordWrap === 'on'}
            style={{
              height: 29,
              width: 29,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 'var(--radius-sm)',
              border: `1px solid ${wordWrap === 'on' ? 'var(--accent)' : 'var(--border-subtle)'}`,
              backgroundColor: wordWrap === 'on' ? 'var(--accent-soft)' : 'var(--bg-subtle)',
              color: wordWrap === 'on' ? 'var(--accent)' : 'var(--text-secondary)',
              cursor: 'pointer',
            }}
          >
            <WrapText size={13} />
          </button>

          <button
            type="button"
            onClick={() => editorRef.current?.getAction('editor.action.formatDocument')?.run()}
            title="Format document (Shift+Alt+F)"
            aria-label="Format document"
            style={{
              height: 29,
              padding: '0 8px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-secondary)',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            <Sparkles size={12} />
            <span>Format</span>
          </button>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--bg-subtle)',
              height: 29,
            }}
          >
            <button
              type="button"
              onClick={() => setFontSize((f) => Math.max(11, f - 1))}
              aria-label="Decrease font size"
              style={{
                width: 22,
                height: '100%',
                border: 'none',
                background: 'none',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Minus size={11} />
            </button>
            <span className="mono" style={{ fontSize: 11, padding: '0 3px', color: 'var(--text-muted)' }}>
              {fontSize}
            </span>
            <button
              type="button"
              onClick={() => setFontSize((f) => Math.min(20, f + 1))}
              aria-label="Increase font size"
              style={{
                width: 22,
                height: '100%',
                border: 'none',
                background: 'none',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Plus size={11} />
            </button>
          </div>

          <button
            type="button"
            onClick={onRun}
            disabled={isRunning || !activeFile}
            title="Run active file (Ctrl/Cmd + Enter)"
            style={{
              height: 29,
              padding: '0 13px',
              borderRadius: 'var(--radius-sm)',
              border: 'none',
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-text)',
              fontSize: 12.5,
              fontWeight: 600,
              cursor: isRunning ? 'wait' : !activeFile ? 'not-allowed' : 'pointer',
              opacity: !activeFile ? 0.55 : 1,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            {isRunning ? <Loader2 size={13} /> : <Play size={12} />}
            <span>{isRunning ? 'Running…' : 'Run'}</span>
          </button>
        </div>
      </div>

      {/* Monaco Editor */}
      <div
        ref={editorContainerRef}
        style={{
          position: 'relative',
          flex: 1,
          minHeight: 240,
          width: '100%',
          backgroundColor: 'var(--bg-editor)',
        }}
      >
        <div style={{ position: 'absolute', inset: 0 }}>
          <Editor
            height="100%"
            width="100%"
            path={`tracelab://${language}/${activeFile?.id ?? 'none'}`}
            language={language}
            value={code}
            theme={theme === 'dark' ? 'vs-dark' : 'light'}
            onChange={(val) => onChange(val ?? '')}
            onMount={handleMount}
            options={{
              fontFamily: "'JetBrains Mono', 'Fira Code', ui-monospace, monospace",
              fontLigatures: true,
              fontSize,
              lineNumbers: 'on',
              glyphMargin: true,
              folding: true,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 4,
              insertSpaces: true,
              autoIndent: 'full',
              autoClosingBrackets: 'always',
              autoClosingQuotes: 'always',
              bracketPairColorization: { enabled: true },
              renderLineHighlight: 'all',
              wordWrap,
              padding: { top: 10, bottom: 10 },
            }}
          />
        </div>
      </div>

      {/* Keyboard Hints */}
      <div
        style={{
          padding: '4px 12px',
          borderTop: '1px solid var(--border-subtle)',
          backgroundColor: 'var(--bg-subtle)',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 14,
          fontSize: 11,
          color: 'var(--text-muted)',
        }}
      >
        <span>
          <kbd className="mono">Ctrl/Cmd+Enter</kbd> Run
        </span>
        <span>
          <kbd className="mono">Ctrl/Cmd+S</kbd> Save
        </span>
        <span>
          <kbd className="mono">Ctrl/Cmd+Shift+S</kbd> Save As
        </span>
        <span>
          <kbd className="mono">Ctrl/Cmd+F</kbd> Find
        </span>
      </div>
    </section>
  );
}
