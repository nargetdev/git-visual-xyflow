import type { Node, Edge } from '@xyflow/react';

export interface CommitNotes {
  keywords: string[];
  images: string[];
  refs: string[];
  body: string;
}

export interface CommitData {
  hash: string;
  shortHash: string;
  message: string;
  description?: string;
  author: string;
  date: string;
  parents: string[];
  branches: string[];
  notes?: CommitNotes;
}

export interface GitGraphData {
  commits: CommitData[];
  repoPath: string;
  branch: string;
}

export interface CommitNodeData extends Record<string, unknown> {
  commit: CommitData;
  onRefClick: (ref: string, commitHash: string) => void;
  highlighted: boolean;
}

export type CommitNode = Node<CommitNodeData, 'commit'>;
export type CommitEdge = Edge;

export interface FilePreviewData {
  path: string;
  commit: string;
  content: string;
}
