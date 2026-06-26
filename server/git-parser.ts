import { execSync } from 'child_process';
import path from 'path';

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

function git(args: string, cwd: string): string {
  try {
    return execSync(`git ${args}`, {
      cwd,
      encoding: 'utf-8',
      maxBuffer: 10 * 1024 * 1024,
      timeout: 15000,
    }).trim();
  } catch {
    return '';
  }
}

function parseNotes(raw: string): CommitNotes {
  const keywords: string[] = [];
  const images: string[] = [];
  const refs: string[] = [];
  const bodyLines: string[] = [];
  let inBody = false;

  for (const line of raw.split('\n')) {
    const trimmed = line.trim();

    if (trimmed === '---') {
      inBody = true;
      continue;
    }

    if (inBody) {
      bodyLines.push(line);
      continue;
    }

    const kwMatch = trimmed.match(/^keywords?\s*:\s*(.+)/i);
    if (kwMatch) {
      keywords.push(
        ...kwMatch[1].split(',').map((k) => k.trim()).filter(Boolean)
      );
      continue;
    }

    const imgMatch = trimmed.match(/^images?\s*:\s*(.+)/i);
    if (imgMatch) {
      images.push(imgMatch[1].trim());
      continue;
    }

    const refMatch = trimmed.match(/^refs?\s*:\s*(.+)/i);
    if (refMatch) {
      refs.push(refMatch[1].trim());
      continue;
    }

    // Lines that don't match any structured prefix go to body
    if (trimmed) {
      bodyLines.push(line);
    }
  }

  return {
    keywords,
    images,
    refs,
    body: bodyLines.join('\n').trim(),
  };
}

export function getCommits(
  repoPath: string,
  limit = 80,
  branch = ''
): GitGraphData {
  const absPath = path.resolve(repoPath);

  const branchArg = branch || '--all --not --glob=refs/notes/*';
  const SEP = '@@GV_SEP@@';
  const END = '@@GV_END@@';

  const format = [
    '%H',     // hash
    '%h',     // short hash
    '%s',     // subject
    '%b',     // body (description)
    '%an',    // author name
    '%ai',    // author date ISO
    '%P',     // parent hashes (space-separated)
    '%D',     // ref names (branches, tags)
  ].join(SEP);

  const logOutput = git(
    `log ${branchArg} --topo-order -n ${limit} --format="${format}${END}"`,
    absPath
  );

  if (!logOutput) {
    return { commits: [], repoPath: absPath, branch: branch || 'all' };
  }

  // Gather all notes at once
  const notesListOutput = git('notes list', absPath);
  const notesMap = new Map<string, string>();

  if (notesListOutput) {
    for (const line of notesListOutput.split('\n')) {
      const parts = line.trim().split(/\s+/);
      if (parts.length === 2) {
        const commitHash = parts[1];
        const noteContent = git(`notes show ${commitHash}`, absPath);
        if (noteContent) {
          notesMap.set(commitHash, noteContent);
        }
      }
    }
  }

  const entries = logOutput.split(END).filter((e) => e.trim());

  const commits: CommitData[] = entries.map((entry) => {
    const fields = entry.trim().split(SEP);
    const hash = fields[0] || '';
    const shortHash = fields[1] || '';
    const message = fields[2] || '';
    const description = fields[3] || '';
    const author = fields[4] || '';
    const date = fields[5] || '';
    const parents = (fields[6] || '').split(' ').filter(Boolean);
    const refsRaw = fields[7] || '';
    const branches = refsRaw
      .split(',')
      .map((r) => r.trim())
      .filter(Boolean);

    const commit: CommitData = {
      hash,
      shortHash,
      message,
      description: description.trim(),
      author,
      date,
      parents,
      branches,
    };

    const noteRaw = notesMap.get(hash);
    if (noteRaw) {
      commit.notes = parseNotes(noteRaw);
    }

    return commit;
  });

  return {
    commits,
    repoPath: absPath,
    branch: branch || 'all',
  };
}

export function getFileContent(
  repoPath: string,
  filePath: string,
  commitHash?: string
): string {
  const absPath = path.resolve(repoPath);
  if (commitHash) {
    return git(`show ${commitHash}:${filePath}`, absPath);
  }
  // Fall back to reading from working tree
  try {
    const { readFileSync } = require('fs');
    return readFileSync(path.join(absPath, filePath), 'utf-8');
  } catch {
    return '';
  }
}
