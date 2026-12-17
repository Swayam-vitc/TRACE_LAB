import { useState, useEffect, useRef } from 'react';
import { FilePlus, X, AlertCircle } from 'lucide-react';
import type { Language } from '../../types/trace';
import type { WorkspaceNode } from '../../types/workspace';
import { VISUALIZER_TEMPLATES } from '../visualizer/templates';

interface NewFileModalProps {
  open: boolean;
  defaultLanguage: Language;
  defaultParentId: string | null;
  folders: WorkspaceNode[];
  existingNodes: WorkspaceNode[];
  onClose: () => void;
  onCreate: (params: {
    fullName: string;
    language: Language;
    parentId: string | null;
    initialContent: string;
  }) => Promise<void>;
}

export function NewFileModal({
  open,
  defaultLanguage,
  defaultParentId,
  folders,
  existingNodes,
  onClose,
  onCreate,
}: NewFileModalProps) {
  const [baseName, setBaseName] = useState('');
  const [language, setLanguage] = useState<Language>(defaultLanguage);
  const [parentId, setParentId] = useState<string>(defaultParentId ?? '');
  const [templateId, setTemplateId] = useState<string>('empty');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setBaseName('');
      setLanguage(defaultLanguage);
      setParentId(defaultParentId ?? '');
      setTemplateId('empty');
      setError(null);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open, defaultLanguage, defaultParentId]);

  if (!open) return null;

  const ext = language === 'c' ? '.c' : '.py';
  const cleanedBase = baseName.trim().replace(/\.(c|py)$/i, '');
  const fullName = cleanedBase ? `${cleanedBase}${ext}` : '';

  const templates = VISUALIZER_TEMPLATES[language];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!cleanedBase || !/^[a-zA-Z0-9_-]{1,56}$/.test(cleanedBase)) {
      setError('Filename must be 1–56 characters using letters, numbers, underscores, or hyphens.');
      return;
    }

    const targetParent = parentId || null;
    const duplicate = existingNodes.some(
      (n) => (n.parent_id ?? null) === targetParent && n.name.toLowerCase() === fullName.toLowerCase()
    );
    if (duplicate) {
      setError(`A file named "${fullName}" already exists in that folder.`);
      return;
    }

    let initialContent = '';
    if (templateId === 'empty') {
      initialContent =
        language === 'c'
          ? `#include <stdio.h>\n\nint main() {\n    \n    return 0;\n}\n`
          : `# ${fullName}\n`;
    } else {
      const tpl = templates.find((t) => t.id === templateId);
      initialContent = tpl?.code ?? '';
    }

    setSubmitting(true);
    try {
      await onCreate({
        fullName,
        language,
        parentId: targetParent,
        initialContent,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create file.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-file-title"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 18, 24, 0.55)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        zIndex: 70,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 440,
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-md)',
          padding: 22,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FilePlus size={17} style={{ color: 'var(--accent)' }} />
            <h2 id="new-file-title" style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>
              New File
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
          >
            <X size={16} />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              marginBottom: 12,
              padding: '8px 10px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--error-soft)',
              border: '1px solid var(--error)',
              color: 'var(--error)',
              fontSize: 12.5,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <AlertCircle size={14} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label htmlFor="new-file-name" style={{ display: 'block', fontSize: 12.5, fontWeight: 500, marginBottom: 5 }}>
              Filename (extension added automatically)
            </label>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <input
                ref={inputRef}
                id="new-file-name"
                type="text"
                value={baseName}
                onChange={(e) => setBaseName(e.target.value)}
                placeholder="e.g. binary_search"
                className="mono"
                style={{
                  flex: 1,
                  height: 36,
                  padding: '0 10px',
                  borderTopLeftRadius: 'var(--radius-sm)',
                  borderBottomLeftRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-strong)',
                  borderRight: 'none',
                  backgroundColor: 'var(--bg-editor)',
                  color: 'var(--text-primary)',
                  fontSize: 13,
                }}
              />
              <span
                className="mono"
                style={{
                  height: 36,
                  padding: '0 10px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  borderTopRightRadius: 'var(--radius-sm)',
                  borderBottomRightRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-strong)',
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-secondary)',
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                {ext}
              </span>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label htmlFor="new-file-lang" style={{ display: 'block', fontSize: 12.5, fontWeight: 500, marginBottom: 5 }}>
                Language
              </label>
              <select
                id="new-file-lang"
                value={language}
                onChange={(e) => {
                  setLanguage(e.target.value as Language);
                  setTemplateId('empty');
                }}
                style={{
                  width: '100%',
                  height: 36,
                  padding: '0 8px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-strong)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  fontSize: 13,
                }}
              >
                <option value="c">C (.c)</option>
                <option value="python">Python (.py)</option>
              </select>
            </div>

            <div>
              <label htmlFor="new-file-folder" style={{ display: 'block', fontSize: 12.5, fontWeight: 500, marginBottom: 5 }}>
                Folder
              </label>
              <select
                id="new-file-folder"
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                style={{
                  width: '100%',
                  height: 36,
                  padding: '0 8px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-strong)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  fontSize: 13,
                }}
              >
                <option value="">Project root (/)</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    /{f.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="new-file-template" style={{ display: 'block', fontSize: 12.5, fontWeight: 500, marginBottom: 5 }}>
              Starter template
            </label>
            <select
              id="new-file-template"
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value)}
              style={{
                width: '100%',
                height: 36,
                padding: '0 8px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-strong)',
                backgroundColor: 'var(--bg-surface)',
                color: 'var(--text-primary)',
                fontSize: 13,
              }}
            >
              <option value="empty">Empty file</option>
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.label} — {tpl.description}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                height: 36,
                padding: '0 14px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-strong)',
                backgroundColor: 'transparent',
                color: 'var(--text-primary)',
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !cleanedBase}
              style={{
                height: 36,
                padding: '0 16px',
                borderRadius: 'var(--radius-sm)',
                border: 'none',
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-text)',
                fontSize: 13,
                fontWeight: 600,
                cursor: submitting || !cleanedBase ? 'not-allowed' : 'pointer',
                opacity: !cleanedBase ? 0.55 : 1,
              }}
            >
              {submitting ? 'Creating…' : `Create ${fullName || 'File'}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
