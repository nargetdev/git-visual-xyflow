import express from 'express';
import cors from 'cors';
import path from 'path';
import os from 'os';
import { exec } from 'child_process';
import { getCommits, getFileContent } from './git-parser.js';

const app = express();
const PORT = Number(process.env.PORT) || 3777;

// Determine target git repo
let rawRepo = process.env.GIT_REPO || process.env.npm_config_repo_to_visualize;

const repoArgIndex = process.argv.indexOf('--repo-to-visualize');
if (repoArgIndex !== -1 && process.argv[repoArgIndex + 1]) {
  rawRepo = process.argv[repoArgIndex + 1];
} else if (!rawRepo) {
  // Check if it was passed as --repo-to-visualize=...
  const equalMatch = process.argv.find((arg) => arg.startsWith('--repo-to-visualize='));
  if (equalMatch) {
    rawRepo = equalMatch.split('=')[1];
  }
}

if (!rawRepo) {
  rawRepo = process.cwd();
}

// Expand tilde (~) if present
if (rawRepo.startsWith('~')) {
  rawRepo = path.join(os.homedir(), rawRepo.slice(1));
}

const DEFAULT_REPO = path.resolve(rawRepo);

// Parse polling interval argument
let pollingIntervalStr = process.env.REPO_GIT_PULL_POLLING_INTERVAL_MS;

const intervalArgIndex = process.argv.indexOf('--repo-git-pull-polling-interval-ms');
if (intervalArgIndex !== -1 && process.argv[intervalArgIndex + 1]) {
  pollingIntervalStr = process.argv[intervalArgIndex + 1];
} else if (!pollingIntervalStr) {
  // Check if it was passed as --repo-git-pull-polling-interval-ms=...
  const equalMatch = process.argv.find((arg) => arg.startsWith('--repo-git-pull-polling-interval-ms='));
  if (equalMatch) {
    pollingIntervalStr = equalMatch.split('=')[1];
  }
}

let pollingIntervalMs = 500;
if (pollingIntervalStr) {
  const cleanStr = pollingIntervalStr.toLowerCase().replace('ms', '').trim();
  const parsed = parseInt(cleanStr, 10);
  if (!isNaN(parsed)) {
    pollingIntervalMs = parsed;
  }
}

// Parse SSH key path argument
let sshKeyPath = process.env.REPO_SSH_KEY_PATH;

const sshKeyArgIndex = process.argv.indexOf('--repo-ssh-key-path');
if (sshKeyArgIndex !== -1 && process.argv[sshKeyArgIndex + 1]) {
  sshKeyPath = process.argv[sshKeyArgIndex + 1];
} else if (!sshKeyPath) {
  // Check if it was passed as --repo-ssh-key-path=...
  const equalMatch = process.argv.find((arg) => arg.startsWith('--repo-ssh-key-path='));
  if (equalMatch) {
    sshKeyPath = equalMatch.split('=')[1];
  }
}

if (sshKeyPath) {
  // Expand tilde (~) if present
  if (sshKeyPath.startsWith('~')) {
    sshKeyPath = path.join(os.homedir(), sshKeyPath.slice(1));
  }
  sshKeyPath = path.resolve(sshKeyPath);
}

let lastErrorMsg = '';
let lastStdoutMsg = '';
let isPulling = false;

function startPolling(repoPath: string, intervalMs: number, sshKey: string | undefined) {
  if (intervalMs <= 0) {
    console.log(`[git-visual] background git fetch polling disabled`);
    return;
  }

  if (sshKey) {
    console.log(`[git-visual] using SSH key for fetch: ${sshKey}`);
  }
  console.log(`[git-visual] starting background git fetch polling every ${intervalMs}ms on repo: ${repoPath}`);

  const poll = () => {
    if (isPulling) {
      setTimeout(poll, intervalMs);
      return;
    }

    const execOptions: { cwd: string; env?: typeof process.env } = { cwd: repoPath };
    if (sshKey) {
      execOptions.env = {
        ...process.env,
        GIT_SSH_COMMAND: `ssh -i ${sshKey} -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new`
      };
    }

    isPulling = true;
    exec('git fetch --all', execOptions, (error, stdout, stderr) => {
      isPulling = false;

      const currentStdout = stdout ? stdout.trim() : '';
      const currentStderr = stderr ? stderr.trim() : '';

      if (error) {
        const errorMsg = error.message.trim();
        if (errorMsg !== lastErrorMsg) {
          console.error(`[git-visual] git fetch error:\n${errorMsg}`);
          lastErrorMsg = errorMsg;
        }
      } else {
        // Reset lastErrorMsg on successful fetch
        lastErrorMsg = '';

        // Log any output from git fetch --all (updates, new branches, etc.)
        const output = (currentStdout + '\n' + currentStderr).trim();
        if (output) {
          if (output !== lastStdoutMsg) {
            console.log(`[git-visual] git fetch:\n${output}`);
            lastStdoutMsg = output;
          }
        } else {
          lastStdoutMsg = '';
        }
      }

      setTimeout(poll, intervalMs);
    });
  };

  setTimeout(poll, intervalMs);
}


app.use(cors());
app.use(express.json());

app.get('/api/commits', (req, res) => {
  const repoPath = (req.query.repo as string) || DEFAULT_REPO;
  const limit = Number(req.query.limit) || 80;
  const branch = (req.query.branch as string) || '';

  try {
    const data = getCommits(repoPath, limit, branch);
    res.json(data);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

app.get('/api/file', (req, res) => {
  const repoPath = (req.query.repo as string) || DEFAULT_REPO;
  const filePath = req.query.path as string;
  const commit = req.query.commit as string | undefined;

  if (!filePath) {
    res.status(400).json({ error: 'path query parameter is required' });
    return;
  }

  // Basic path traversal guard
  const resolved = path.resolve(repoPath, filePath);
  if (!resolved.startsWith(path.resolve(repoPath))) {
    res.status(403).json({ error: 'path traversal not allowed' });
    return;
  }

  try {
    const content = getFileContent(repoPath, filePath, commit);
    res.json({ path: filePath, commit: commit || 'HEAD', content });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

// Serve static images from the repo (for image notes)
app.get('/api/image', (req, res) => {
  const repoPath = (req.query.repo as string) || DEFAULT_REPO;
  const imgPath = req.query.path as string;

  if (!imgPath) {
    res.status(400).json({ error: 'path query parameter is required' });
    return;
  }

  const resolved = path.resolve(repoPath, imgPath);
  if (!resolved.startsWith(path.resolve(repoPath))) {
    res.status(403).json({ error: 'path traversal not allowed' });
    return;
  }

  res.sendFile(resolved);
});

app.listen(PORT, () => {
  console.log(`[git-visual] server listening on http://localhost:${PORT}`);
  console.log(`[git-visual] default repo: ${DEFAULT_REPO}`);
  startPolling(DEFAULT_REPO, pollingIntervalMs, sshKeyPath);
});
