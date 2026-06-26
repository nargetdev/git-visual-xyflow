# git-visual-xyflow

A visual git commit graph explorer built with [React Flow](https://xyflow.com/) and [dagre](https://github.com/dagrejs/dagre).

Parses a git repository's commit history and reads `git notes` metadata to display **keywords**, **images**, and **file references** directly on each commit node in the graph.

## Features

- Directed acyclic graph of git commits laid out with dagre
- Custom commit nodes showing hash, message, author, date, and branch refs
- Git notes metadata rendered inline: keywords (as colored badges), images (thumbnails), and file references (clickable links)
- Click a file reference to preview its content (renders Markdown)
- Toggle between vertical and horizontal layouts
- Point at any local git repository
- MiniMap and zoom controls

## Quick Start

```bash
npm install
npm run seed-notes   # (optional) populate sample commits + git notes for demo
npm run dev           # starts backend (port 3777) + frontend (port 5173)
```

Open <http://localhost:5173>.

## Command Line Arguments

You can pass arguments to the backend server to configure its behavior:

| Argument | Environment Variable | Default | Description |
|---|---|---|---|
| `--repo-to-visualize` | `GIT_REPO` / `npm_config_repo_to_visualize` | Current working directory | The path to the Git repository to be visualized. |
| `--repo-git-pull-polling-interval-ms` | `REPO_GIT_PULL_POLLING_INTERVAL_MS` | `500ms` | The polling interval at which the daemon executes a `git fetch --all` to pick up remote updates. Set to `0` to disable background pulling. |
| `--repo-ssh-key-path` | `REPO_SSH_KEY_PATH` | none | Optional path to an SSH private key to use for authenticating git operations with remote repositories (e.g. `~/.ssh/arch__26.06.04`). |

## Git Notes Format

Annotate commits with structured notes:

```bash
git notes add -m "keywords: react, layout, bugfix
image: screenshots/before.png
ref: docs/architecture.md
---
Free-form description that provides additional context."
```

Supported fields:
| Prefix | Description |
|------------|---------------------------------------------|
| `keywords` | Comma-separated tags (rendered as badges) |
| `image` | Path or URL to an image (rendered as thumb) |
| `ref` | Path to a file in the repo (clickable link) |
| `---` | Separator before free-form body text |

## Architecture

```
├── server/
│   ├── index.ts          Express API server
│   └── git-parser.ts     Git command execution + notes parsing
├── src/
│   ├── App.tsx            Main React Flow graph
│   ├── types.ts           Shared TypeScript interfaces
│   ├── components/
│   │   ├── CommitNode.tsx  Custom node with metadata
│   │   └── FilePreview.tsx Markdown file preview overlay
│   └── utils/
│       └── layout.ts      Dagre layout helper
└── scripts/
    └── seed-notes.sh      Sample data seeder
```

## API

| Endpoint | Params | Description |
|--------------|--------------------------------------|------------------------------|
| `GET /api/commits` | `repo`, `limit`, `branch` | Commit graph with notes |
| `GET /api/file` | `repo`, `path`, `commit` | File content at a commit |
| `GET /api/image` | `repo`, `path` | Serve an image from the repo |

## License

MIT
