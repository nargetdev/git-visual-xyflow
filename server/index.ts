import express from 'express';
import cors from 'cors';
import path from 'path';
import { getCommits, getFileContent } from './git-parser.js';

const app = express();
const PORT = Number(process.env.PORT) || 3777;
const DEFAULT_REPO = process.env.GIT_REPO || process.cwd();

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
});
