# Architecture

This project uses a client-server architecture:

- **Frontend**: React + React Flow + dagre for graph visualization
- **Backend**: Express.js server that shells out to `git` commands

## Data Flow

1. Client requests `/api/commits`
2. Server runs `git log` and `git notes` commands
3. Server parses output into structured JSON
4. Client renders commit graph with dagre layout
