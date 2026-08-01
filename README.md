# depserve-cli

Command-line client for [DepServe](https://github.com/mra9994/depserve).

## Prerequisites

- Node.js **>= 18** (LTS recommended)
- `git` on your PATH (`git archive` is used for deploys)

### Method 1 — global install (primary)

```bash
npm install -g github:mra9994/depserve-cli
```

### Method 2 — clone + link (contributors)

```bash
git clone https://github.com/mra9994/depserve-cli.git
cd depserve-cli
npm install
npm link
```

### Verify

```bash
depserve --version
depserve --help
```

### First-time setup

```bash
depserve login
```

Prompts for API URL + token (issued by your operator). Saves `~/.depserve/config.json` with mode `0600`.

### Uninstall

```bash
npm uninstall -g depserve-cli
# config is NOT removed automatically:
rm -rf ~/.depserve
```

## Commands

| Command | Description |
|---|---|
| `depserve login` | Store API URL + token |
| `depserve deploy [project]` | `git archive` → upload → live SSE logs |
| `depserve status [project]` | Deploy type, last deploy, recent tags |
| `depserve env pull [project]` | Print or write env files (`-o dir`) |
| `depserve env push [project] [path]` | Upload local env file |
| `depserve logs [project]` | Tail live logs |

Global flag: `--insecure` skips TLS verification (**off by default**, prints a loud warning). Use only for local/dev.

### Per-repository project configuration

Create `depserve.json` in the root of the Git repository to deploy without passing an ID each time:

```json
{ "projectId": "00000000-0000-4000-8000-000000000000" }
```

Project commands use this local ID before the global `defaultProject`. An explicit ID, such as `depserve deploy 00000000-0000-4000-8000-000000000000`, overrides `depserve.json`.

`deploy` only archives **tracked** files (`git archive`), so secrets ignored by `.gitignore` are not uploaded.

## Docker

```bash
docker build -t depserve-cli .
docker run --rm -v "$PWD:/work" -v "$HOME/.depserve:/home/depserve/.depserve:ro" \
  depserve-cli deploy 1
```

The container needs the git repo mounted at `/work` and network access to the DepServe API.
