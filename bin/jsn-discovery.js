#!/usr/bin/env node
import process from 'node:process';

const RESOURCES = {
  patterns: {
    table: 'sa_pattern',
    description: 'Discovery patterns (sa_pattern)',
    subcommands: {
      pull: {
        usage: 'pull <name>',
        description: 'Pull a Discovery pattern definition',
      },
      test: {
        usage: 'test <name> --target <ip>',
        description: 'Test a Discovery pattern against a target IP',
      },
      results: {
        usage: 'results <ecc>',
        description: 'Show pattern execution results for an ECC queue record',
      },
      operations: {
        usage: 'operations <name> [--limit <n>]',
        description: 'List operations inside a Discovery pattern',
      },
      parsing_strategies: {
        usage: 'parsing_strategies <name> [--limit <n>]',
        description: 'List parsing strategies inside a Discovery pattern',
      },
    },
  },
  prepost: {
    table: 'sa_pattern_prepost_script',
    description: 'Pattern pre/post processing scripts (sa_pattern_prepost_script)',
    subcommands: {},
  },
  customops: {
    table: 'sa_custom_operation',
    description: 'Pattern custom operations (sa_custom_operation)',
    subcommands: {},
  },
  classifiers: {
    table: 'discovery_classy',
    description: 'Discovery classifiers (discovery_classy)',
    subcommands: {},
  },
  port_probes: {
    table: 'discovery_port_probe',
    description: 'Discovery port probes (discovery_port_probe)',
    subcommands: {},
  },
  runs: {
    table: 'discovery_status',
    aliases: ['discoveries'],
    description: 'Discovery status runs (discovery_status)',
    subcommands: {
      why: {
        usage: 'why <discovery_number>',
        description: 'Pull Discovery logs and explain why a discovery run behaved as it did',
      },
    },
  },
  identifiers: {
    table: 'cmdb_identifier',
    description: 'CMDB / IRE identifiers (cmdb_identifier)',
    subcommands: {},
  },
};

function printRootHelp() {
  console.log('Usage: jsn discovery <resource> [subcommand] [options]\n');
  console.log('ServiceNow ITOM Discovery extension for jsn (shim).\n');
  console.log('Resources:');
  for (const [name, meta] of Object.entries(RESOURCES)) {
    const aliasText = meta.aliases?.length ? ` (aliases: ${meta.aliases.join(', ')})` : '';
    console.log(`  ${name.padEnd(14)} ${meta.description}${aliasText}`);
  }
  console.log('\nPattern subcommands:');
  for (const sub of Object.values(RESOURCES.patterns.subcommands)) {
    console.log(`  jsn discovery patterns ${sub.usage}`);
  }
  console.log('\nRun diagnostics:');
  console.log('  jsn discovery runs why <discovery_number>');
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
const profile = process.env.JSN_PROFILE || '(default)';

if (second === '--help' || second === '-h') {
  console.log(`Usage: jsn discovery ${name} [subcommand] [options]`);
  console.log(`Table: ${meta.table} — ${meta.description}`);
  const subs = Object.values(meta.subcommands);
  if (subs.length) {
    console.log('\nSubcommands:');
    for (const sub of subs) {
      console.log(`  ${sub.usage.padEnd(36)} ${sub.description}`);
    }
  }
  process.exit(0);
}

if (second && meta.subcommands[second]) {
  console.log(`[shim] jsn-discovery: ${name} ${second}`);
  console.log(`  table:   ${meta.table}`);
  console.log(`  profile: ${profile}`);
  console.log(`  args:    ${JSON.stringify(rest)}`);
  process.exit(0);
}

console.log(`[shim] jsn-discovery: ${name}${second ? ` ${second}` : ''}`);
console.log(`  table:   ${meta.table}`);
console.log(`  profile: ${profile}`);
console.log(`  args:    ${JSON.stringify(second ? [second, ...rest] : rest)}`);
