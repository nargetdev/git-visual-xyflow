import dagre from '@dagrejs/dagre';
import type { CommitData, CommitNode, CommitEdge } from '../types';

const BASE_NODE_WIDTH = 280;
const BASE_NODE_HEIGHT = 70;
const NOTE_HEIGHT_PER_LINE = 22;

function estimateNodeHeight(commit: CommitData): number {
  let height = BASE_NODE_HEIGHT;
  if (commit.description) {
    height += NOTE_HEIGHT_PER_LINE * 2;
  }
  if (commit.notes) {
    if (commit.notes.keywords.length > 0) height += NOTE_HEIGHT_PER_LINE;
    if (commit.notes.refs.length > 0)
      height += NOTE_HEIGHT_PER_LINE * commit.notes.refs.length;
    if (commit.notes.images.length > 0) height += 80;
    if (commit.notes.body) height += NOTE_HEIGHT_PER_LINE * 2;
  }
  return height;
}

export type LayoutDirection = 'TB' | 'LR';

export function layoutCommitGraph(
  commits: CommitData[],
  direction: LayoutDirection = 'TB',
  onRefClick: (ref: string, commitHash: string) => void
): { nodes: CommitNode[]; edges: CommitEdge[] } {
  const g = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
  const isHorizontal = direction === 'LR';

  g.setGraph({
    rankdir: direction,
    nodesep: 40,
    ranksep: 60,
    marginx: 20,
    marginy: 20,
  });

  const commitMap = new Map(commits.map((c) => [c.hash, c]));

  commits.forEach((commit) => {
    const height = estimateNodeHeight(commit);
    g.setNode(commit.hash, { width: BASE_NODE_WIDTH, height });
  });

  const edges: CommitEdge[] = [];

  commits.forEach((commit) => {
    commit.parents.forEach((parentHash) => {
      if (commitMap.has(parentHash)) {
        g.setEdge(parentHash, commit.hash);
        edges.push({
          id: `${parentHash}->${commit.hash}`,
          source: parentHash,
          target: commit.hash,
          type: 'smoothstep',
          animated: false,
          style: { stroke: '#475569', strokeWidth: 2 },
        });
      }
    });
  });

  dagre.layout(g);

  const nodes: CommitNode[] = commits.map((commit) => {
    const pos = g.node(commit.hash);
    const height = estimateNodeHeight(commit);
    return {
      id: commit.hash,
      type: 'commit',
      position: {
        x: pos.x - BASE_NODE_WIDTH / 2,
        y: pos.y - height / 2,
      },
      data: {
        commit,
        onRefClick,
        highlighted: false,
      },
      targetPosition: isHorizontal ? 'left' : 'top',
      sourcePosition: isHorizontal ? 'right' : 'bottom',
    } as CommitNode;
  });

  return { nodes, edges };
}
