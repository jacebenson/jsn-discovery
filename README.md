# jsn-discovery

A `jsn` extension for ServiceNow ITOM Discovery (available as both `jsn discovery` and `jsn disco`).

## Resources

| Command | ServiceNow Table | Status |
| :--- | :--- | :--- |
| `jsn discovery patterns` | `sa_pattern` | `list`, `pull` live; `test`/`results`/`operations`/`parsing_strategies` shimmed |
| `jsn discovery prepost` | `sa_pattern_prepost_script` | `list` live |
| `jsn discovery customops` | `sa_custom_operation` | `list` live |
| `jsn discovery classifiers` | `discovery_classy` | `list` live |
| `jsn discovery port_probes` | `discovery_port_probe` | `list` live |
| `jsn discovery runs` (alias: `discoveries`) | `discovery_status` | `list`, `why` live |
| `jsn discovery identifiers` | `cmdb_identifier` | `list` live |

## Examples

```sh
jsn discovery classifiers list --limit 5
jsn disco identifiers list --limit 5 --json
jsn discovery patterns pull "Linux Server"
jsn discovery runs why DIS0010001
jsn --profile prod disco classifiers list --limit 5
```

## Installing & Adding to `PATH`

`jsn` discovers extensions by looking for executables named `jsn-<name>` on your `PATH`. Because `package.json` declares both `jsn-discovery` and `jsn-disco` in `"bin"`, any of these puts both commands on `PATH`:

### Option A: `npm link` (recommended for local development)
```sh
git clone https://github.com/jacebenson/jsn-discovery.git
cd jsn-discovery
npm link
```
**What `npm link` does:** It creates symlinks in npm's global `bin` directory (e.g., `~/.npm-global/bin` or `/usr/local/bin`, which is already on your `PATH`) pointing `jsn-discovery` and `jsn-disco` directly to this repo's `bin/jsn-discovery.js`. Edits you make locally take effect immediately without reinstalling. Run `npm unlink -g jsn-discovery` to remove the symlinks.

### Option B: Install directly from GitHub
```sh
npm install -g git+https://github.com/jacebenson/jsn-discovery.git
```

### Option C: Manual symlinks in `~/.local/bin` (no npm required)
```sh
mkdir -p ~/.local/bin
ln -s "$(pwd)/bin/jsn-discovery.js" ~/.local/bin/jsn-discovery
ln -s "$(pwd)/bin/jsn-discovery.js" ~/.local/bin/jsn-disco
export PATH="$HOME/.local/bin:$PATH"   # add to ~/.bashrc or ~/.zshrc
```

## How It Calls `jsn`

This extension never reads passwords, cookies, or OAuth tokens. Every ServiceNow query shells out to `jsn ... --json` with `process.env` intact:

```js
const res = spawnSync('jsn', ['records', 'list', '--table', 'discovery_classy', '--json'], {
  encoding: 'utf8',
  env: process.env,
});
const { data } = JSON.parse(res.stdout);
```

When you run `jsn --profile prod discovery classifiers list`, `jsn` sets `JSN_PROFILE=prod` in the child environment, so every nested `jsn` call automatically targets `prod` and enforces its read-only and mutation guards.
