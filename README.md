# jsn-discovery

A `jsn` extension for ServiceNow ITOM Discovery (available as both `jsn discovery` and `jsn disco`). Currently shimmed with `console.log` stubs while designing the command surface.

## Resources

| Command | ServiceNow Table |
| :--- | :--- |
| `jsn discovery patterns` | `sa_pattern` |
| `jsn discovery prepost` | `sa_pattern_prepost_script` |
| `jsn discovery customops` | `sa_custom_operation` |
| `jsn discovery classifiers` | `discovery_classy` |
| `jsn discovery port_probes` | `discovery_port_probe` |
| `jsn discovery runs` (alias: `discoveries`) | `discovery_status` |
| `jsn discovery identifiers` | `cmdb_identifier` |

## Planned Subcommands

```sh
jsn discovery patterns pull <name>
jsn discovery patterns test <name> --target <ip>
jsn discovery patterns results <ecc>
jsn discovery patterns operations <name> --limit <n>
jsn discovery patterns parsing_strategies <name> --limit <n>
jsn discovery runs why <discovery_number>
```

## Local Setup

```sh
npm link
jsn discovery --help
```
