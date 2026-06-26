import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  Panel,
  useNodesState,
  useEdgesState,
  useReactFlow,
  type NodeTypes,
  BackgroundVariant,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import CommitNodeComponent from './components/CommitNode';
import FilePreview from './components/FilePreview';
import { layoutCommitGraph, type LayoutDirection } from './utils/layout';
import type { CommitData, CommitNodeData, GitGraphData, CommitNode, CommitEdge } from './types';
import './App.css';

const nodeTypes: NodeTypes = {
  commit: CommitNodeComponent,
};

function commitMatchesQuery(commit: CommitData, q: string): boolean {
  const lower = q.toLowerCase();
  if (commit.shortHash.toLowerCase().includes(lower)) return true;
  if (commit.message.toLowerCase().includes(lower)) return true;
  if (commit.author.toLowerCase().includes(lower)) return true;
  if (commit.branches.some((b) => b.toLowerCase().includes(lower))) return true;
  if (commit.notes) {
    if (commit.notes.keywords.some((k) => k.toLowerCase().includes(lower))) return true;
    if (commit.notes.refs.some((r) => r.toLowerCase().includes(lower))) return true;
    if (commit.notes.body.toLowerCase().includes(lower)) return true;
  }
  return false;
}

function FlowInner() {
  const { setCenter, getNode } = useReactFlow<CommitNode, CommitEdge>();
  const [graphData, setGraphData] = useState<GitGraphData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [direction, setDirection] = useState<LayoutDirection>('TB');
  const [limit, setLimit] = useState(80);
  const [repoPath, setRepoPath] = useState('');
  const [repoInput, setRepoInput] = useState('');
  const [showPanels, setShowPanels] = useState(true);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.getAttribute('contenteditable') === 'true')
      ) {
        return;
      }

      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setShowPanels((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const [previewFile, setPreviewFile] = useState<{
    path: string;
    commit: string;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [matchIds, setMatchIds] = useState<string[]>([]);
  const [matchIdx, setMatchIdx] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);

  const [nodes, setNodes, onNodesChange] = useNodesState<CommitNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<CommitEdge>([]);

  const onRefClick = useCallback((ref: string, commitHash: string) => {
    setPreviewFile({ path: ref, commit: commitHash });
  }, []);

  const fetchCommits = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ limit: String(limit) });
      if (repoPath) params.set('repo', repoPath);

      const res = await fetch(`/api/commits?${params}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: GitGraphData = await res.json();
      setGraphData(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [limit, repoPath]);

  useEffect(() => {
    fetchCommits();
  }, [fetchCommits]);

  useEffect(() => {
    // Set up a silent periodic background poll to fetch new commits
    const interval = setInterval(() => {
      const fetchCommitsSilent = async () => {
        try {
          const params = new URLSearchParams({ limit: String(limit) });
          if (repoPath) params.set('repo', repoPath);

          const res = await fetch(`/api/commits?${params}`);
          if (res.ok) {
            const data: GitGraphData = await res.json();
            // Deep compare to avoid unnecessary state updates & re-layouts
            setGraphData((prev) => {
              if (JSON.stringify(prev) !== JSON.stringify(data)) {
                return data;
              }
              return prev;
            });
          }
        } catch {
          // Ignore polling errors
        }
      };

      fetchCommitsSilent();
    }, 2000);

    return () => clearInterval(interval);
  }, [limit, repoPath]);

  useEffect(() => {
    if (!graphData?.commits.length) return;
    const { nodes: n, edges: e } = layoutCommitGraph(
      graphData.commits,
      direction,
      onRefClick
    );
    setNodes(n);
    setEdges(e);
  }, [graphData, direction, onRefClick, setNodes, setEdges]);

  // Recompute matches when query or graph data changes
  useEffect(() => {
    if (!graphData || !searchQuery.trim()) {
      setMatchIds([]);
      setMatchIdx(0);
      return;
    }
    const ids = graphData.commits
      .filter((c) => commitMatchesQuery(c, searchQuery.trim()))
      .map((c) => c.hash);
    setMatchIds(ids);
    setMatchIdx(0);
  }, [searchQuery, graphData]);

  // Navigate viewport to the current match & highlight matched nodes
  useEffect(() => {
    const currentMatchId = matchIds[matchIdx] ?? null;

    setNodes((prev) =>
      prev.map((n) => {
        const d = n.data as CommitNodeData;
        const shouldHighlight = matchIds.includes(n.id);
        if (d.highlighted === shouldHighlight) return n;
        return { ...n, data: { ...d, highlighted: shouldHighlight } };
      })
    );

    if (!currentMatchId) return;
    const node = getNode(currentMatchId);
    if (!node) return;

    const x = node.position.x + (node.measured?.width ?? 280) / 2;
    const y = node.position.y + (node.measured?.height ?? 70) / 2;
    setCenter(x, y, { zoom: 1.1, duration: 400 });
  }, [matchIds, matchIdx, setNodes, setCenter, getNode]);

  const advanceMatch = useCallback(() => {
    if (matchIds.length === 0) return;
    setMatchIdx((prev) => (prev + 1) % matchIds.length);
  }, [matchIds]);

  const commitStats = useMemo(() => {
    if (!graphData) return null;
    const total = graphData.commits.length;
    const withNotes = graphData.commits.filter((c) => c.notes).length;
    return { total, withNotes };
  }, [graphData]);

  return (
    <div className="app-container">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.1}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#334155" />
        <Controls position="bottom-right" />
        {showPanels && (
          <MiniMap
            nodeColor={(node) => {
              const data = node.data as { commit?: { notes?: unknown } } | undefined;
              return data?.commit?.notes ? '#6366f1' : '#334155';
            }}
            maskColor="rgba(15, 23, 42, 0.7)"
            style={{ background: '#1e293b' }}
          />
        )}

        {showPanels && (
          <Panel position="top-left" className="control-panel">
            <div className="panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="panel-title">Git Visual</div>
              <button
                onClick={() => setShowPanels(false)}
                title="Hide UI (Press H)"
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#64748b',
                  cursor: 'pointer',
                  fontSize: '14px',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  transition: 'color 0.15s, background-color 0.15s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = '#ef4444';
                  e.currentTarget.style.backgroundColor = 'rgba(239, 68, 68, 0.1)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = '#64748b';
                  e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                ✕
              </button>
            </div>

          <div className="panel-row search-row">
            <input
              ref={searchRef}
              className="panel-input search-input"
              type="text"
              placeholder="Search keywords, messages, authors..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  advanceMatch();
                }
                if (e.key === 'Escape') {
                  setSearchQuery('');
                  searchRef.current?.blur();
                }
              }}
            />
            {matchIds.length > 0 && (
              <span className="search-count">
                {matchIdx + 1}/{matchIds.length}
              </span>
            )}
            {searchQuery && matchIds.length === 0 && (
              <span className="search-count no-match">0</span>
            )}
          </div>

          <div className="panel-row">
            <input
              className="panel-input"
              type="text"
              placeholder="repo path (default: cwd)"
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setRepoPath(repoInput);
              }}
            />
            <button
              className="panel-btn"
              onClick={() => setRepoPath(repoInput)}
            >
              Load
            </button>
          </div>

          <div className="panel-row">
            <label className="panel-label">
              Commits:
              <input
                className="panel-input panel-input-sm"
                type="number"
                min={1}
                max={500}
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value) || 80)}
              />
            </label>
            <button className="panel-btn" onClick={fetchCommits}>
              Refresh
            </button>
          </div>

          <div className="panel-row">
            <button
              className={`panel-btn ${direction === 'TB' ? 'active' : ''}`}
              onClick={() => setDirection('TB')}
            >
              Vertical
            </button>
            <button
              className={`panel-btn ${direction === 'LR' ? 'active' : ''}`}
              onClick={() => setDirection('LR')}
            >
              Horizontal
            </button>
          </div>

          {commitStats && (
            <div className="panel-stats">
              {commitStats.total} commits &middot;{' '}
              {commitStats.withNotes} with notes
            </div>
          )}

          {graphData?.repoPath && (
            <div className="panel-repo-path" title={graphData.repoPath}>
              {graphData.repoPath}
            </div>
          )}
        </Panel>
        )}

        {!showPanels && (
          <Panel position="top-left">
            <button
              className="panel-btn"
              onClick={() => setShowPanels(true)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 12px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
              }}
              title="Show Panels (Press H)"
            >
              <span>👁️</span> Show UI (H)
            </button>
          </Panel>
        )}

        {loading && (
          <Panel position="top-center" className="status-panel">
            <div className="loading-spinner" />
            Loading commits...
          </Panel>
        )}

        {error && (
          <Panel position="top-center" className="status-panel error">
            Error: {error}
          </Panel>
        )}
      </ReactFlow>

      {previewFile && (
        <FilePreview
          filePath={previewFile.path}
          commitHash={previewFile.commit}
          repoPath={repoPath || undefined}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ReactFlowProvider>
      <FlowInner />
    </ReactFlowProvider>
  );
}
