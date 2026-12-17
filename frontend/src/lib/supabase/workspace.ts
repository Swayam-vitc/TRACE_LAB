import { supabase } from './client';
import type { Language } from '../../types/trace';
import type { FileContentRecord, Project, WorkspaceNode } from '../../types/workspace';

export interface ProjectTree {
  project: Project;
  nodes: WorkspaceNode[];
}

export interface SessionRestoreState {
  projectId: string;
  activeFileId: string;
  openFileIds: string[];
  cursorByFile?: Record<string, { lineNumber: number; column: number }>;
}

const SESSION_KEY_PREFIX = 'tracelab_session_';
const OFFLINE_CACHE_PREFIX = 'tracelab_offline_file_';

export function saveLocalSessionState(userId: string, state: SessionRestoreState): void {
  try {
    localStorage.setItem(`${SESSION_KEY_PREFIX}${userId}`, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalSessionState(userId: string): SessionRestoreState | null {
  try {
    const raw = localStorage.getItem(`${SESSION_KEY_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as SessionRestoreState) : null;
  } catch {
    return null;
  }
}

export function cacheOfflineFileEdit(fileId: string, content: string, baseRevision: number): void {
  try {
    localStorage.setItem(
      `${OFFLINE_CACHE_PREFIX}${fileId}`,
      JSON.stringify({ content, baseRevision, updatedAt: Date.now() })
    );
  } catch {
    // Ignore
  }
}

export function getOfflineFileEdit(
  fileId: string
): { content: string; baseRevision: number; updatedAt: number } | null {
  try {
    const raw = localStorage.getItem(`${OFFLINE_CACHE_PREFIX}${fileId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearOfflineFileEdit(fileId: string): void {
  try {
    localStorage.removeItem(`${OFFLINE_CACHE_PREFIX}${fileId}`);
  } catch {
    // Ignore
  }
}

export async function listProjects(ownerId: string): Promise<Project[]> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as Project[];
}

export async function createProject(ownerId: string, name: string): Promise<Project> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Project name cannot be empty.');

  const { data, error } = await supabase
    .from('projects')
    .insert({ owner_id: ownerId, name: trimmed })
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return data as Project;
}

export async function ensureDefaultProject(
  ownerId: string,
  defaultC: string,
  defaultPy: string
): Promise<ProjectTree> {
  const existing = await listProjects(ownerId);
  if (existing.length > 0) {
    const nodes = await listProjectNodes(existing[0].id);
    return { project: existing[0], nodes };
  }

  const project = await createProject(ownerId, 'My TraceLab Project');
  const srcFolder = await createFolder(project.id, null, 'src');
  await createFile(project.id, srcFolder.id, 'main.c', 'c', defaultC);
  await createFile(project.id, srcFolder.id, 'main.py', 'python', defaultPy);
  const nodes = await listProjectNodes(project.id);
  return { project, nodes };
}

export async function listProjectNodes(projectId: string): Promise<WorkspaceNode[]> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('workspace_nodes')
    .select('*')
    .eq('project_id', projectId)
    .order('node_type', { ascending: false }) // folders first
    .order('name', { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as WorkspaceNode[];
}

export async function createFolder(
  projectId: string,
  parentId: string | null,
  name: string
): Promise<WorkspaceNode> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const trimmed = name.trim();
  if (!/^[a-zA-Z0-9_.-]{1,48}$/.test(trimmed)) {
    throw new Error('Folder name must be 1–48 characters (letters, numbers, _, ., -).');
  }

  const { data, error } = await supabase
    .from('workspace_nodes')
    .insert({
      project_id: projectId,
      parent_id: parentId,
      node_type: 'folder',
      name: trimmed,
      language: null,
    })
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error(`A folder or file named "${trimmed}" already exists here.`);
    }
    throw new Error(error.message);
  }
  return data as WorkspaceNode;
}

export async function createFile(
  projectId: string,
  parentId: string | null,
  fullName: string,
  language: Language,
  initialContent: string
): Promise<WorkspaceNode> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const trimmed = fullName.trim();
  if (!/^[a-zA-Z0-9_.-]{1,64}$/.test(trimmed)) {
    throw new Error('Invalid filename. Use letters, numbers, underscores, or hyphens.');
  }

  const { data: node, error: nodeErr } = await supabase
    .from('workspace_nodes')
    .insert({
      project_id: projectId,
      parent_id: parentId,
      node_type: 'file',
      name: trimmed,
      language,
    })
    .select('*')
    .single();

  if (nodeErr) {
    if (nodeErr.code === '23505') {
      throw new Error(`"${trimmed}" already exists in this folder.`);
    }
    throw new Error(nodeErr.message);
  }

  const created = node as WorkspaceNode;
  const { error: contentErr } = await supabase.from('file_contents').insert({
    file_id: created.id,
    content: initialContent,
    revision: 1,
  });

  if (contentErr) {
    throw new Error(contentErr.message);
  }

  return created;
}

export async function renameWorkspaceNode(nodeId: string, nextName: string): Promise<WorkspaceNode> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const trimmed = nextName.trim();
  if (!/^[a-zA-Z0-9_.-]{1,64}$/.test(trimmed)) {
    throw new Error('Invalid name.');
  }

  const { data, error } = await supabase
    .from('workspace_nodes')
    .update({ name: trimmed })
    .eq('id', nodeId)
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error(`"${trimmed}" already exists in this folder.`);
    }
    throw new Error(error.message);
  }
  return data as WorkspaceNode;
}

export async function deleteWorkspaceNode(nodeId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('workspace_nodes').delete().eq('id', nodeId);
  if (error) throw new Error(error.message);
}

export async function fetchFileContent(fileId: string): Promise<FileContentRecord> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase
    .from('file_contents')
    .select('*')
    .eq('file_id', fileId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) {
    return {
      file_id: fileId,
      content: '',
      revision: 1,
      updated_at: new Date().toISOString(),
    };
  }
  return data as FileContentRecord;
}

export async function saveFileContent(
  fileId: string,
  content: string,
  expectedRevision: number
): Promise<FileContentRecord> {
  if (!supabase) throw new Error('Supabase is not configured.');

  // Check current revision on server to avoid overwriting newer edits from another tab
  const current = await fetchFileContent(fileId);
  if (current.revision > expectedRevision) {
    throw new Error(
      `Version conflict: file was updated to revision ${current.revision} elsewhere. Reload or Save As.`
    );
  }

  const nextRevision = Math.max(expectedRevision, current.revision) + 1;
  const { data, error } = await supabase
    .from('file_contents')
    .upsert(
      {
        file_id: fileId,
        content,
        revision: nextRevision,
      },
      { onConflict: 'file_id' }
    )
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  clearOfflineFileEdit(fileId);
  return data as FileContentRecord;
}
