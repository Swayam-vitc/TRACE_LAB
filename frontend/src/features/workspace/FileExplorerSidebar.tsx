import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  FilePlus,
  Folder,
  FolderOpen,
  FolderPlus,
  PanelLeftClose,
  PanelLeftOpen,
  Trash2,
} from 'lucide-react';
import type { Project, WorkspaceNode } from '../../types/workspace';

interface FileExplorerSidebarProps {
  projects: Project[];
  activeProject: Project | null;
  nodes: WorkspaceNode[];
  activeFileId: string | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectProject: (projectId: string) => void;
  onCreateProject: (name: string) => Promise<void>;
  onSelectFile: (fileId: string) => void;
  onOpenNewFile: (parentId: string | null) => void;
  onCreateFolder: (parentId: string | null, name: string) => Promise<void>;
  onDeleteNode: (nodeId: string) => Promise<void>;
}

export function FileExplorerSidebar({
  projects,
  activeProject,
  nodes,
  activeFileId,
  collapsed,
  onToggleCollapse,
  onSelectProject,
  onCreateProject,
  onSelectFile,
  onOpenNewFile,
  onCreateFolder,
  onDeleteNode,
}: FileExplorerSidebarProps) {
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [creatingProject, setCreatingProject] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (collapsed) {
    return (
      <aside
        aria-label="Workspace explorer collapsed"
        style={{
          width: 38,
          borderRight: '1px solid var(--border-subtle)',
          backgroundColor: 'var(--bg-surface)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          paddingTop: 10,
          gap: 10,
          flexShrink: 0,
        }}
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Expand file explorer"
          aria-label="Expand file explorer"
          style={{
            width: 28,
            height: 28,
            borderRadius: 4,
            border: '1px solid var(--border-subtle)',
            backgroundColor: 'var(--bg-subtle)',
            color: 'var(--text-secondary)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <PanelLeftOpen size={14} />
        </button>
        <button
          type="button"
          onClick={() => onOpenNewFile(null)}
          title="New File"
          aria-label="New File"
          style={{
            width: 28,
            height: 28,
            borderRadius: 4,
            border: 'none',
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-text)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <FilePlus size={14} />
        </button>
      </aside>
    );
  }

  const toggleFolder = (id: string) => {
    setExpandedFolders((prev) => ({ ...prev, [id]: !(prev[id] ?? true) }));
  };

  const handleFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) return;
    setError(null);
    try {
      await onCreateFolder(null, folderName.trim());
      setFolderName('');
      setCreatingFolder(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create folder');
    }
  };

  const handleProjectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectName.trim()) return;
    setError(null);
    try {
      await onCreateProject(projectName.trim());
      setProjectName('');
      setCreatingProject(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create project');
    }
  };

  const renderNodes = (parentId: string | null, depth: number) => {
    const children = nodes
      .filter((n) => (n.parent_id ?? null) === parentId)
      .sort((a, b) => {
        if (a.node_type !== b.node_type) return a.node_type === 'folder' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

    return children.map((node) => {
      if (node.node_type === 'folder') {
        const isOpen = expandedFolders[node.id] ?? true;
        return (
          <div key={node.id}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: `4px 8px 4px ${8 + depth * 12}px`,
                cursor: 'pointer',
                borderRadius: 4,
                fontSize: 12.5,
                color: 'var(--text-primary)',
              }}
              onClick={() => toggleFolder(node.id)}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                {isOpen ? (
                  <FolderOpen size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                ) : (
                  <Folder size={14} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                )}
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 500 }}>
                  {node.name}
                </span>
              </span>
              <span style={{ display: 'inline-flex', gap: 2 }}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenNewFile(node.id);
                  }}
                  title={`New file in ${node.name}`}
                  aria-label={`New file in ${node.name}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: 2,
                  }}
                >
                  <FilePlus size={12} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (window.confirm(`Delete folder "${node.name}" and its contents?`)) {
                      void onDeleteNode(node.id);
                    }
                  }}
                  title={`Delete ${node.name}`}
                  aria-label={`Delete ${node.name}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: 2,
                  }}
                >
                  <Trash2 size={11} />
                </button>
              </span>
            </div>
            {isOpen && renderNodes(node.id, depth + 1)}
          </div>
        );
      }

      const active = node.id === activeFileId;
      return (
        <div
          key={node.id}
          onClick={() => onSelectFile(node.id)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: `4px 8px 4px ${12 + depth * 12}px`,
            borderRadius: 4,
            cursor: 'pointer',
            fontSize: 12.5,
            backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
            color: active ? 'var(--accent)' : 'var(--text-secondary)',
            fontWeight: active ? 600 : 400,
          }}
        >
          <span className="mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <FileCode2 size={13} style={{ flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {node.name}
            </span>
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (window.confirm(`Delete "${node.name}"?`)) {
                void onDeleteNode(node.id);
              }
            }}
            title={`Delete ${node.name}`}
            aria-label={`Delete ${node.name}`}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              padding: 2,
              opacity: 0.7,
            }}
          >
            <Trash2 size={11} />
          </button>
        </div>
      );
    });
  };

  return (
    <aside
      aria-label="Workspace file explorer"
      style={{
        width: 232,
        borderRight: '1px solid var(--border-subtle)',
        backgroundColor: 'var(--bg-surface)',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
      }}
    >
      {/* Explorer Header */}
      <div
        style={{
          padding: '8px 10px',
          borderBottom: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
        }}
      >
        <span style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--text-muted)' }}>
          Explorer
        </span>
        <button
          type="button"
          onClick={onToggleCollapse}
          title="Collapse file explorer"
          aria-label="Collapse file explorer"
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--text-muted)',
            cursor: 'pointer',
            padding: 2,
          }}
        >
          <PanelLeftClose size={14} />
        </button>
      </div>

      {/* Project Selector */}
      <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 6 }}>
        <div style={{ display: 'flex', gap: 4 }}>
          <select
            aria-label="Select project"
            value={activeProject?.id ?? ''}
            onChange={(e) => onSelectProject(e.target.value)}
            style={{
              flex: 1,
              height: 28,
              padding: '0 6px',
              borderRadius: 4,
              border: '1px solid var(--border-strong)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-primary)',
              fontSize: 12,
              fontWeight: 600,
              minWidth: 0,
            }}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setCreatingProject((v) => !v)}
            title="New project"
            style={{
              height: 28,
              padding: '0 8px',
              borderRadius: 4,
              border: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-primary)',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            +
          </button>
        </div>

        {creatingProject && (
          <form onSubmit={handleProjectSubmit} style={{ display: 'flex', gap: 4 }}>
            <input
              type="text"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="Project name"
              autoFocus
              style={{
                flex: 1,
                height: 26,
                padding: '0 6px',
                borderRadius: 4,
                border: '1px solid var(--accent)',
                backgroundColor: 'var(--bg-editor)',
                color: 'var(--text-primary)',
                fontSize: 12,
                minWidth: 0,
              }}
            />
            <button
              type="submit"
              style={{
                height: 26,
                padding: '0 8px',
                borderRadius: 4,
                border: 'none',
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-text)',
                fontSize: 11.5,
                cursor: 'pointer',
              }}
            >
              Add
            </button>
          </form>
        )}

        {/* Prominent New File + New Folder Actions */}
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            onClick={() => onOpenNewFile(null)}
            style={{
              flex: 1,
              height: 28,
              borderRadius: 4,
              border: 'none',
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-text)',
              fontSize: 12,
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 5,
              cursor: 'pointer',
            }}
          >
            <FilePlus size={13} />
            <span>New File</span>
          </button>
          <button
            type="button"
            onClick={() => setCreatingFolder((v) => !v)}
            title="New Folder"
            aria-label="New Folder"
            style={{
              width: 30,
              height: 28,
              borderRadius: 4,
              border: '1px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-secondary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <FolderPlus size={13} />
          </button>
        </div>

        {creatingFolder && (
          <form onSubmit={handleFolderSubmit} style={{ display: 'flex', gap: 4 }}>
            <input
              type="text"
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="Folder name"
              autoFocus
              style={{
                flex: 1,
                height: 26,
                padding: '0 6px',
                borderRadius: 4,
                border: '1px solid var(--accent)',
                backgroundColor: 'var(--bg-editor)',
                color: 'var(--text-primary)',
                fontSize: 12,
                minWidth: 0,
              }}
            />
            <button
              type="submit"
              style={{
                height: 26,
                padding: '0 8px',
                borderRadius: 4,
                border: 'none',
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-text)',
                fontSize: 11.5,
                cursor: 'pointer',
              }}
            >
              Add
            </button>
          </form>
        )}

        {error && <div style={{ fontSize: 11.5, color: 'var(--error)' }}>{error}</div>}
      </div>

      {/* File Tree */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 6 }}>
        {nodes.length === 0 ? (
          <div style={{ padding: 10, fontSize: 12, color: 'var(--text-muted)' }}>
            No files yet. Click <strong>New File</strong> to start.
          </div>
        ) : (
          renderNodes(null, 0)
        )}
      </div>
    </aside>
  );
}
