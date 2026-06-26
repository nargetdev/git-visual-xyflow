import { memo } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { CommitNodeData } from '../types';

const KEYWORD_COLORS = [
  '#6366f1', '#ec4899', '#14b8a6', '#f59e0b',
  '#8b5cf6', '#06b6d4', '#ef4444', '#22c55e',
];

function hashColor(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return KEYWORD_COLORS[Math.abs(hash) % KEYWORD_COLORS.length];
}

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

function CommitNodeComponent({ data }: NodeProps) {
  const { commit, onRefClick, highlighted } = data as unknown as CommitNodeData;
  const hasNotes = !!commit.notes;
  const hasBranches = commit.branches.length > 0;

  const classes = [
    'commit-node',
    hasNotes && 'has-notes',
    highlighted && 'search-hit',
  ].filter(Boolean).join(' ');

  return (
    <div className={classes}>
      <Handle type="target" position={Position.Top} className="handle" />

      <div className="commit-header">
        <span className="commit-hash">{commit.shortHash}</span>
        {hasBranches && (
          <div className="branch-tags">
            {commit.branches.map((b) => (
              <span key={b} className="branch-tag">{b}</span>
            ))}
          </div>
        )}
      </div>

      <div className="commit-message" title={commit.message}>
        {commit.message}
      </div>

      {commit.description && (
        <div className="commit-description" title={commit.description}>
          {commit.description}
        </div>
      )}

      <div className="commit-meta">
        <span className="commit-author">{commit.author}</span>
        <span className="commit-date">{formatDate(commit.date)}</span>
      </div>

      {commit.notes && (
        <div className="commit-notes">
          {commit.notes.keywords.length > 0 && (
            <div className="note-keywords">
              {commit.notes.keywords.map((kw) => (
                <span
                  key={kw}
                  className="keyword-badge"
                  style={{ backgroundColor: hashColor(kw) }}
                >
                  {kw}
                </span>
              ))}
            </div>
          )}

          {commit.notes.images.length > 0 && (
            <div className="note-images">
              {commit.notes.images.map((img) => {
                const src = img.startsWith('http')
                  ? img
                  : `/api/image?path=${encodeURIComponent(img)}`;
                return (
                  <img
                    key={img}
                    src={src}
                    alt="note attachment"
                    className="note-image-thumb"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />
                );
              })}
            </div>
          )}

          {commit.notes.refs.length > 0 && (
            <div className="note-refs">
              {commit.notes.refs.map((ref) => (
                <button
                  key={ref}
                  className="ref-link"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRefClick(ref, commit.hash);
                  }}
                >
                  <span className="ref-icon">&#128206;</span>
                  {ref}
                </button>
              ))}
            </div>
          )}

          {commit.notes.body && (
            <div className="note-body">{commit.notes.body}</div>
          )}
        </div>
      )}

      <Handle type="source" position={Position.Bottom} className="handle" />
    </div>
  );
}

export default memo(CommitNodeComponent);
