#!/usr/bin/env node
import process from 'node:process';
import { spawnSync } from 'node:child_process';

const RESOURCES = {
  patterns: {
    table: 'sa_pattern',
    fields: 'sys_id,name,ci_type,cpattern_type',
    description: 'Discovery patterns (sa_pattern)',
    subcommands: {
      list: { usage: 'list [--limit <n>] [--query <q>] [--json]', description: 'List Discovery patterns' },
      pull: { usage: 'pull <name> [--json]', description: 'Pull a Discovery pattern definition (ndl)' },
      test: { usage: 'test <name> --target <ip>', description: '[shim] Test a Discovery pattern against a target IP' },
      results: { usage: 'results <ecc>', description: '[shim] Show pattern execution results for an ECC queue record' },
      operations: { usage: 'operations <name> [--limit <n>] [--json]', description: 'List step operations inside a Discovery pattern (parsed from ndl)' },
      parsing_strategies: { usage: 'parsing_strategies <name> [--limit <n>]', description: '[shim] List parsing strategies inside a Discovery pattern' },
    },
  },
  prepost: {
    table: 'sa_pattern_prepost_script',
    fields: 'sys_id,name,active,when_to_exec',
    description: 'Pattern pre/post processing scripts (sa_pattern_prepost_script)',
    subcommands: {
      list: { usage: 'list [--limit <n>] [--query <q>] [--json]', description: 'List pre/post scripts' },
    },
  },
  customops: {
    table: 'sa_custom_operation',
    fields: 'sys_id,name,active',
    description: 'Pattern custom operations (sa_custom_operation)',
    subcommands: {
      list: { usage: 'list [--limit <n>] [--query <q>] [--json]', description: 'List custom operations' },
    },
  },
  classifiers: {
    table: 'discovery_classy',
    fields: 'sys_id,name,table',
    description: 'Discovery classifiers (discovery_classy)',
    subcommands: {
      list: { usage: 'list [--limit <n>] [--query <q>] [--json]', description: 'List Discovery classifiers' },
    },
  },
  port_probes: {
    table: 'discovery_port_probe',
    fields: 'sys_id,name,active',
    description: 'Discovery port probes (discovery_port_probe)',
    subcommands: {
      list: { usage: 'list [--limit <n>] [--query <q>] [--json]', description: 'List Discovery port probes' },
    },
  },
  runs: {
    table: 'discovery_status',
    fields: 'sys_id,number,state,description',
    aliases: ['discoveries'],
    description: 'Discovery status runs (discovery_status)',
    subcommands: {
      list: { usage: 'list [--limit <n>] [--query <q>] [--json]', description: 'List Discovery status runs' },
      why: { usage: 'why <discovery_number> [--json]', description: 'Pull discovery_log entries for a Discovery run' },
    },
  },
  identifiers: {
    table: 'cmdb_identifier',
    fields: 'sys_id,name,applies_to,active',
    description: 'CMDB / IRE identifiers (cmdb_identifier)',
    subcommands: {
      list: { usage: 'list [--limit <n>] [--query <q>] [--json]', description: 'List CMDB / IRE identifiers' },
    },
  },
};

function runJsn(args) {
  const jsnBin = process.env.JSN_BIN || 'jsn';
  const isJsFile = jsnBin.endsWith('.js') || jsnBin.endsWith('.mjs');
  const cmd = isJsFile ? process.execPath : jsnBin;
  const fullArgs = isJsFile ? [jsnBin, ...args, '--json'] : [...args, '--json'];

  const res = spawnSync(cmd, fullArgs, { encoding: 'utf8', env: process.env });
  if (res.error) {
    console.error(`Failed to run jsn: ${res.error.message}`);
    process.exit(1);
  }
  let parsed;
  try {
    parsed = JSON.parse(res.stdout);
  } catch {
    process.stderr.write(res.stderr || res.stdout);
    process.exit(res.status ?? 1);
  }
  if (!parsed.ok) {
    console.error(`jsn error (${parsed.code ?? 'error'}): ${parsed.error}`);
    process.exit(res.status || 1);
  }
  return parsed.data;
}

function parseFlags(tokens) {
  const positionals = [];
  const flags = {};
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === '--json') {
      flags.json = true;
    } else if ((t === '--limit' || t === '--query' || t === '--target') && tokens[i + 1] !== undefined) {
      flags[t.slice(2)] = tokens[++i];
    } else if (t.startsWith('--') && t.includes('=')) {
      const [k, v] = t.slice(2).split('=');
      flags[k] = v;
    } else {
      positionals.push(t);
    }
  }
  return { positionals, flags };
}

function printTable(rows, columns) {
  if (!rows.length) {
    console.log('No records found.');
    return;
  }
  const widths = columns.map((col) =>
    Math.max(col.length, ...rows.map((r) => String(r[col] ?? '').length)),
  );
  const line = (vals) => vals.map((v, i) => String(v ?? '').padEnd(widths[i])).join('  ');
  console.log(line(columns.map((c) => c.toUpperCase())));
  console.log(widths.map((w) => '-'.repeat(w)).join('  '));
  for (const row of rows) {
    console.log(line(columns.map((c) => row[c] ?? '')));
  }
}

function printRootHelp() {
  console.log('Usage: jsn discovery <resource> [subcommand] [options]');
  console.log('       jsn disco <resource> [subcommand] [options]\n');
  console.log('ServiceNow ITOM Discovery extension for jsn.\n');
  console.log('Resources:');
  for (const [name, meta] of Object.entries(RESOURCES)) {
    const aliasText = meta.aliases?.length ? ` (aliases: ${meta.aliases.join(', ')})` : '';
    console.log(`  ${name.padEnd(14)} ${meta.description}${aliasText}`);
  }
  console.log('\nLive commands:');
  console.log('  jsn discovery <resource> list [--limit <n>] [--query <q>] [--json]');
  console.log('  jsn discovery patterns pull <name> [--json]');
  console.log('  jsn discovery patterns operations <name> [--limit <n>] [--json]');
  console.log('  jsn discovery runs why <discovery_number> [--json]');
}

function resolveResource(token) {
  if (!token) return null;
  if (RESOURCES[token]) return { name: token, meta: RESOURCES[token] };
  for (const [name, meta] of Object.entries(RESOURCES)) {
    if (meta.aliases?.includes(token)) return { name, meta };
  }
  return null;
}

const args = process.argv.slice(2);
const [first, second, ...rest] = args;

if (!first || first === '--help' || first === '-h') {
  printRootHelp();
  process.exit(0);
}

if (first === '--version' || first === '-v') {
  console.log('jsn-discovery 0.1.0');
  process.exit(0);
}

const resolved = resolveResource(first);
if (!resolved) {
  console.error(`Unknown discovery resource: ${first}`);
  console.error('Run "jsn discovery --help" for available resources.');
  process.exit(2);
}

const { name, meta } = resolved;

if (second === '--help' || second === '-h') {
  console.log(`Usage: jsn discovery ${name} [subcommand] [options]`);
  console.log(`Table: ${meta.table} — ${meta.description}`);
  const subs = Object.values(meta.subcommands);
  if (subs.length) {
    console.log('\nSubcommands:');
    for (const sub of subs) {
      console.log(`  ${sub.usage.padEnd(42)} ${sub.description}`);
    }
  }
  process.exit(0);
}

// Default bare resource (e.g. `jsn discovery classifiers`) or explicit `list`
if (!second || second === 'list') {
  const { flags } = parseFlags(second === 'list' ? rest : [second, ...rest].filter(Boolean));
  const jsnArgs = ['records', 'list', '--table', meta.table, '--fields', meta.fields];
  if (flags.limit) jsnArgs.push('--limit', String(flags.limit));
  if (flags.query) jsnArgs.push('--query', String(flags.query));

  const data = runJsn(jsnArgs);
  if (flags.json) {
    console.log(JSON.stringify(data, null, 2));
  } else {
    const cols = meta.fields.split(',');
    console.log(`${name} (${meta.table}) — ${data.count} of ${data.pagination?.total ?? data.count}`);
    printTable(data.records ?? [], cols);
  }
  process.exit(0);
}

// `jsn discovery patterns pull <name>`
if (name === 'patterns' && second === 'pull') {
  const { positionals, flags } = parseFlags(rest);
  const patternName = positionals[0];
  if (!patternName) {
    console.error('Usage: jsn discovery patterns pull <name> [--json]');
    process.exit(2);
  }
  const data = runJsn([
    'records', 'list',
    '--table', 'sa_pattern',
    '--query', `name=${patternName}`,
    '--fields', 'sys_id,name,ci_type,cpattern_type,ndl',
    '--limit', '1',
  ]);
  const record = data.records?.[0];
  if (!record) {
    console.error(`Pattern not found: ${patternName}`);
    process.exit(1);
  }
  if (flags.json) {
    console.log(JSON.stringify(record, null, 2));
  } else {
    console.log(`# ${record.name} (${record.sys_id}) — ci_type=${record.ci_type || 'n/a'}\n`);
    console.log(record.ndl || '(empty ndl)');
  }
  process.exit(0);
}

// `jsn discovery patterns operations <name> [--limit <n>]`
if (name === 'patterns' && second === 'operations') {
  const { positionals, flags } = parseFlags(rest);
  const patternName = positionals[0];
  if (!patternName) {
    console.error('Usage: jsn discovery patterns operations <name> [--limit <n>] [--json]');
    process.exit(2);
  }
  const data = runJsn([
    'records', 'list',
    '--table', 'sa_pattern',
    '--query', `name=${patternName}`,
    '--fields', 'sys_id,name,ci_type,ndl',
    '--limit', '1',
  ]);
  const record = data.records?.[0];
  if (!record) {
    console.error(`Pattern not found: ${patternName}`);
    process.exit(1);
  }
  const ndl = String(record.ndl || '');
  const steps = [];
  const stepRe = /step\s*\{\s*name\s*=\s*"([^"]*)"\s*(?:comment\s*=\s*"[^"]*"\s*)?([a-zA-Z0-9_]+)\s*\{/g;
  let match;
  while ((match = stepRe.exec(ndl)) !== null) {
    steps.push({ index: steps.length + 1, name: match[1], operation: match[2] });
  }
  const limit = flags.limit ? Math.max(1, Number.parseInt(flags.limit, 10) || steps.length) : steps.length;
  const shown = steps.slice(0, limit);
  if (flags.json) {
    console.log(JSON.stringify({ pattern: record.name, sys_id: record.sys_id, total: steps.length, operations: shown }, null, 2));
  } else {
    console.log(`${record.name} (${record.sys_id}) — ${shown.length} of ${steps.length} operations`);
    printTable(shown, ['index', 'name', 'operation']);
  }
  process.exit(0);
}

// `jsn discovery runs why <discovery_number>`
if (name === 'runs' && second === 'why') {
  const { positionals, flags } = parseFlags(rest);
  const number = positionals[0];
  if (!number) {
    console.error('Usage: jsn discovery runs why <discovery_number> [--json]');
    process.exit(2);
  }
  const statusData = runJsn([
    'records', 'list',
    '--table', 'discovery_status',
    '--query', `number=${number}`,
    '--fields', 'sys_id,number,state,description,started,completed',
    '--limit', '1',
  ]);
  const status = statusData.records?.[0];
  if (!status) {
    console.error(`Discovery run not found: ${number}`);
    process.exit(1);
  }
  const devicesData = runJsn([
    'records', 'list',
    '--table', 'discovery_device_history',
    '--query', `status=${status.sys_id}`,
    '--fields', 'source,classification,last_state,cmdb_ci',
    '--limit', '20',
  ]);
  const logsData = runJsn([
    'records', 'list',
    '--table', 'discovery_log',
    '--query', `status=${status.sys_id}^ORDERBYcreated_on`,
    '--fields', 'level,source,message,created_on',
    '--limit', '50',
  ]);
  const eccData = runJsn([
    'records', 'list',
    '--table', 'ecc_queue',
    '--query', `agent_correlator=${status.sys_id}^ORDERBYsys_created_on`,
    '--fields', 'sys_id,sys_created_on,queue,topic,name,state,error_string',
    '--limit', '50',
  ]);
  if (flags.json) {
    console.log(JSON.stringify({
      status,
      devices: devicesData.records ?? [],
      logs: logsData.records ?? [],
      ecc_queue: eccData.records ?? [],
    }, null, 2));
  } else {
    console.log(`Discovery ${status.number} — state: ${status.state || 'unknown'}`);
    if (status.description) console.log(`Description: ${status.description}`);
    console.log(`\nDevices (${devicesData.count}):`);
    printTable(devicesData.records ?? [], ['source', 'classification', 'last_state', 'cmdb_ci']);
    console.log(`\nLogs (${logsData.count}):`);
    printTable(logsData.records ?? [], ['created_on', 'level', 'source', 'message']);
    console.log(`\nECC Queue (${eccData.count}):`);
    printTable(eccData.records ?? [], ['sys_created_on', 'queue', 'topic', 'name', 'state', 'error_string']);
  }
  process.exit(0);
}

// Remaining shims
const profile = process.env.JSN_PROFILE || '(default)';
console.log(`[shim] jsn-discovery: ${name} ${second}`);
console.log(`  table:   ${meta.table}`);
console.log(`  profile: ${profile}`);
console.log(`  args:    ${JSON.stringify(rest)}`);
