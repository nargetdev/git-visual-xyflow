#!/usr/bin/env bash
# Seed the current repo with sample commits and git notes for demo purposes.
# Run from the repo root: bash scripts/seed-notes.sh

set -e

echo "==> Creating sample files and commits..."

mkdir -p docs

cat > docs/architecture.md << 'DOCEOF'
# Architecture

This project uses a client-server architecture:

- **Frontend**: React + React Flow + dagre for graph visualization
- **Backend**: Express.js server that shells out to `git` commands

## Data Flow

1. Client requests `/api/commits`
2. Server runs `git log` and `git notes` commands
3. Server parses output into structured JSON
4. Client renders commit graph with dagre layout
DOCEOF

cat > docs/contributing.md << 'DOCEOF'
# Contributing

1. Fork the repository
2. Create a feature branch
3. Add git notes to annotate your commits:

```bash
git notes add -m "keywords: bugfix, parser
ref: docs/architecture.md"
```

4. Open a pull request
DOCEOF

git add docs/
git commit -m "Add project documentation" --allow-empty 2>/dev/null || true

cat > docs/roadmap.md << 'DOCEOF'
# Roadmap

- [ ] Branch filtering
- [ ] Search by keyword
- [ ] Timeline view mode
- [ ] Export as SVG/PNG
DOCEOF

git add docs/roadmap.md
git commit -m "Add roadmap document" --allow-empty 2>/dev/null || true

git commit --allow-empty -m "Implement dagre layout engine"
git commit --allow-empty -m "Add custom commit node component"
git commit --allow-empty -m "Wire up Express API for git data"
git commit --allow-empty -m "Style the graph with dark theme"
git commit --allow-empty -m "Add file preview overlay for referenced docs"
git commit --allow-empty -m "Improve edge routing and node spacing"

echo "==> Adding git notes to commits..."

# Get recent commit hashes
COMMITS=($(git log --format='%H' -8))

if [ ${#COMMITS[@]} -ge 8 ]; then
  git notes add -f -m "keywords: documentation, architecture
ref: docs/architecture.md
ref: docs/contributing.md
---
Initial project documentation covering architecture and contributing guidelines." "${COMMITS[7]}"

  git notes add -f -m "keywords: planning, roadmap
ref: docs/roadmap.md
---
Added the project roadmap with upcoming features." "${COMMITS[6]}"

  git notes add -f -m "keywords: layout, dagre, graph
---
Integrated @dagrejs/dagre for automatic directed graph layout.
Supports both vertical (TB) and horizontal (LR) orientations." "${COMMITS[5]}"

  git notes add -f -m "keywords: react, components, ui
---
Custom React Flow node component that renders commit metadata
including keywords, images, and file references." "${COMMITS[4]}"

  git notes add -f -m "keywords: api, backend, express
ref: docs/architecture.md
---
Express server that parses git log and git notes into structured JSON." "${COMMITS[3]}"

  git notes add -f -m "keywords: css, theme, dark-mode
---
Dark theme styling with indigo accent colors." "${COMMITS[2]}"

  git notes add -f -m "keywords: overlay, markdown, preview
ref: docs/contributing.md
---
File preview overlay renders referenced markdown files inline." "${COMMITS[1]}"

  git notes add -f -m "keywords: edges, layout, polish
---
Improved smoothstep edge routing and adjusted dagre node spacing for better readability." "${COMMITS[0]}"
fi

echo "==> Done! Created $(git log --oneline | wc -l) commits with $(git notes list | wc -l) notes."
echo "    Run 'npm run dev' to see the visualization."
