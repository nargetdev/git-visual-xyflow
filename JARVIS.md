# JARVIS Skill: Git Repository Visualizer (`tail` visually)

This document serves as a skill synopsis for JARVIS (the master agent) on how to launch, configure, and manage the interactive git-visual-xyflow tool to "tail" any local Git repository's commit history and metadata visually in the browser.

## Description
This skill runs a dual-port React Flow/Express application that displays a live, polling directed acyclic graph (DAG) layout of git commits, custom interactive commit nodes, tags, inline keywords, and file change previews.

- **Location of Tool**: `/home/soma/vend/git-visual-xyflow`
- **Frontend URL**: `http://localhost:5173`
- **Backend API URL**: `http://localhost:3777`

---

## Capabilities & Features
- **Dynamic DAG Layout**: Computes real-time layout changes of git branches.
- **Git Notes Parsing**: Extracts structured `git notes` metadata (keywords, image attachments, files) directly onto the graph.
- **Active Fetch/Pull Polling**: Continuously executes background fetches to track new changes.
- **SSH/Deploy Key Integration**: Uses specific SSH private keys to authenticate with remote git hosts (e.g., Raspberry Pi git mirrors or GitHub) during polling.

---

## How JARVIS Can Execute This Skill

When the user asks to **"tail a git repo visually"** or **"start the git visualizer"**, follow these instructions:

### 1. Stop Conflicting Instances
Before starting a new visualization instance, make sure any previously running node or client instances on ports `3777` and `5173` are cleared:
```bash
kill -9 $(lsof -t -i:3777) $(lsof -t -i:5173) 2>/dev/null || true
```

### 2. Launch the Visualizer
Run the visualizer using the command below, replacing `<TARGET_REPO_PATH>` and `<SSH_KEY_PATH>` with the appropriate values:

```bash
cd /home/soma/vend/git-visual-xyflow
GIT_REPO="<TARGET_REPO_PATH>" REPO_SSH_KEY_PATH="<SSH_KEY_PATH>" nohup npm run dev > dev.log 2>&1 &
```

#### Standard / Default Example
To visualize the main local repository mirror with its specific SSH deploy key:
- **Repository**: `/home/soma/git-lan-mirrors/validation_at_pi4__gphoto2-rs`
- **SSH Key**: `/home/soma/.ssh/arch__26.06.04`

```bash
cd /home/soma/vend/git-visual-xyflow
GIT_REPO=/home/soma/git-lan-mirrors/validation_at_pi4__gphoto2-rs REPO_SSH_KEY_PATH=/home/soma/.ssh/arch__26.06.04 nohup npm run dev > dev.log 2>&1 &
```

### 3. Verify Server Status
Check the logs to verify everything initialized correctly:
```bash
tail -n 20 /home/soma/vend/git-visual-xyflow/dev.log
```
Look for successful start messages:
```
[client]   ➜  Local:   http://localhost:5173/
[server] [git-visual] server listening on http://localhost:3777
[server] [git-visual] default repo: <TARGET_REPO_PATH>
[server] [git-visual] using SSH key for fetch: <SSH_KEY_PATH>
```

### 4. Stopping/Terminating the Skill
To shut down the visualizer completely and release the ports:
```bash
kill -9 $(lsof -t -i:3777) $(lsof -t -i:5173) 2>/dev/null || true
```
