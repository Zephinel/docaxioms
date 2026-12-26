// Declarative CLI command catalog, argument parser, help formatter, and static shell completion generator.
// Pure metadata + Node built-ins (no imports from check.mjs or engine modules).
import { parseArgs } from "node:util";
import { MODES } from "./profile.mjs";

export const SHELLS = ["zsh", "bash", "fish"];
export const AGENT_HOOK_NAMES = ["claude-code", "codex", "agy", "pi", "opencode"];

const HELP_OPTION = {
  type: "boolean",
  short: "h",
  default: false,
  description: "Show help for this command",
};

const ROOT_OPTION = {
  type: "string",
  default: ".",
  arg: "<dir>",
  kind: "dir",
  description: "Project folder (default: .)",
};

/** Declarative specification of every docaxioms CLI command. */
export const COMMANDS = [
  {
    name: "check",
    summary: "Runs every check",
    usage: [
      "docaxioms check  [--root <dir>] [--report] [--strict-aids] [--require-base] [--json]",
      "docaxioms check  --hook [--root <dir>]    for an agent's hook at the end of a turn",
    ],
    minPositionals: 0,
    maxPositionals: 0,
    options: {
      root: ROOT_OPTION,
      report: { type: "boolean", default: false, description: "Exit 0 on findings; still exits 1 if a check could not run" },
      "strict-aids": { type: "boolean", default: false, description: "Also exit 1 when a review aid has findings" },
      "require-base": { type: "boolean", default: false, description: "Also exit 1 when a comparison base commit is missing" },
      json: { type: "boolean", default: false, description: "Print check results as JSON" },
      hook: { type: "boolean", default: false, description: "Run as an agent end-of-turn hook" },
      help: HELP_OPTION,
    },
  },
  {
    name: "retire",
    summary: "Moves an outdated document to history, after a preview",
    usage: [
      "docaxioms retire <doc> (--successor <doc[#anchor]> | --note <text>) [--status <text>] [--apply <digest>] [--root <dir>]",
    ],
    minPositionals: 1,
    maxPositionals: 1,
    positionalArg: "<doc>",
    positionalKind: "doc",
    options: {
      root: ROOT_OPTION,
      successor: { type: "string", arg: "<doc[#anchor]>", kind: "doc", description: "Document (and optional anchor) that replaces this one" },
      note: { type: "string", arg: "<text>", description: "One-line note saying where the present is described" },
      status: { type: "string", arg: "<text>", description: "Replacement text for an open research status line" },
      apply: { type: "string", arg: "<digest>", description: "Preview digest confirming the retirement edits" },
      help: HELP_OPTION,
    },
  },
  {
    name: "pin",
    summary: "Lists, fills in, moves and refreshes pins",
    usage: [
      "docaxioms pin    [--root <dir>] [--relocate] [--write (--file <doc> | --pin <doc>:<line> | --all)...]",
    ],
    notes: [
      "--all fills only missing hashes; --file and --pin also refresh the pins they name",
    ],
    minPositionals: 0,
    maxPositionals: 0,
    options: {
      root: ROOT_OPTION,
      relocate: { type: "boolean", default: false, description: "Update shifted line numbers or renamed headings without altering hashes" },
      write: { type: "boolean", default: false, description: "Write pin updates for the given scope" },
      file: { type: "string", multiple: true, default: [], arg: "<doc>", kind: "doc", description: "Refresh every pin in this document (repeatable)" },
      pin: { type: "string", multiple: true, default: [], arg: "<doc>:<line>", kind: "doc", description: "Refresh every pin on this document line (repeatable)" },
      all: { type: "boolean", default: false, description: "Fill in missing hashes on new pins" },
      help: HELP_OPTION,
    },
  },
  {
    name: "start",
    summary: "Shows uncommitted changes, the stage card and what to review",
    usage: [
      "docaxioms start  [--root <dir>] [--json]",
    ],
    minPositionals: 0,
    maxPositionals: 0,
    options: {
      root: ROOT_OPTION,
      json: { type: "boolean", default: false, description: "Print session report as JSON" },
      help: HELP_OPTION,
    },
  },
  {
    name: "impact",
    summary: "Lists the passages to review after a change, in order",
    usage: [
      "docaxioms impact [--root <dir>] [--base <ref>] [--json]",
    ],
    minPositionals: 0,
    maxPositionals: 0,
    options: {
      root: ROOT_OPTION,
      base: { type: "string", arg: "<ref>", description: "Git ref to compare with instead of the profile base" },
      json: { type: "boolean", default: false, description: "Print impact report as JSON" },
      help: HELP_OPTION,
    },
  },
  {
    name: "garden",
    summary: "Lists the descriptions to audit against the code",
    usage: [
      "docaxioms garden [--root <dir>] [--json]",
    ],
    minPositionals: 0,
    maxPositionals: 0,
    options: {
      root: ROOT_OPTION,
      json: { type: "boolean", default: false, description: "Print gardening manifest as JSON" },
      help: HELP_OPTION,
    },
  },
  {
    name: "init",
    summary: "Sets up a project with starter documents, pinned rules and profile",
    usage: [
      "docaxioms init   <project> [-d | [--mode <direct|balanced|delegated>] [--docs <folder>]] [--core <folder>]",
    ],
    minPositionals: 1,
    maxPositionals: 1,
    positionalArg: "<project>",
    positionalKind: "dir",
    options: {
      mode: { type: "string", arg: "<mode>", choices: MODES, description: "Autonomy mode: direct, balanced or delegated" },
      docs: { type: "string", arg: "<folder>", kind: "dir", description: "Documents folder inside the project (default: docs)" },
      core: { type: "string", arg: "<folder>", kind: "dir", description: "Pinned rules folder inside the project (default: docaxioms)" },
      defaults: { type: "boolean", short: "d", default: false, description: "Take direct and docs/ without asking" },
      help: HELP_OPTION,
    },
  },
  {
    name: "update",
    summary: "Updates the pinned rules to the installed version",
    usage: [
      "docaxioms update [<project>] [--accept-axioms]",
    ],
    minPositionals: 0,
    maxPositionals: 1,
    positionalArg: "[<project>]",
    positionalKind: "dir",
    options: {
      "accept-axioms": { type: "boolean", default: false, description: "Accept a change to AXIOMS.lock.md on the owner's explicit word" },
      help: HELP_OPTION,
    },
  },
  {
    name: "onboard",
    summary: "Checks how far a project's move to docaxioms is",
    usage: [
      "docaxioms onboard [--root <dir> | --guide]",
    ],
    minPositionals: 0,
    maxPositionals: 0,
    options: {
      root: { type: "string", arg: "<dir>", kind: "dir", description: "Project folder (default: .)" },
      guide: { type: "boolean", default: false, description: "Print the onboarding guide" },
      help: HELP_OPTION,
    },
  },
  {
    name: "hooks",
    summary: "Adds git or coding-agent hooks that run the check",
    usage: [
      "docaxioms hooks  [--root <dir>] [--git] [--agent <name|all>...] [-i]",
      "docaxioms hooks  --print <claude-code|codex|agy|pi|opencode>",
    ],
    minPositionals: 0,
    maxPositionals: 0,
    options: {
      root: { type: "string", arg: "<dir>", kind: "dir", description: "Project folder (default: .)" },
      git: { type: "boolean", default: false, description: "Install Git pre-commit and pre-push hooks" },
      agent: { type: "string", multiple: true, default: [], arg: "<name|all>", choices: [...AGENT_HOOK_NAMES, "all"], description: "Install coding-agent hooks (comma-separated or repeatable; or all)" },
      interactive: { type: "boolean", short: "i", default: false, description: "Choose Git and coding-agent hooks interactively" },
      print: { type: "string", arg: "<agent>", choices: AGENT_HOOK_NAMES, description: "Print a packaged coding-agent hook file to stdout" },
      help: HELP_OPTION,
    },
  },
  {
    name: "completion",
    summary: "Prints a shell completion script for zsh, bash or fish",
    usage: [
      "docaxioms completion <zsh|bash|fish>",
    ],
    minPositionals: 1,
    maxPositionals: 1,
    positionalArg: "<zsh|bash|fish>",
    positionalChoices: SHELLS,
    options: {
      help: HELP_OPTION,
    },
  },
];

export const COMMAND_MAP = new Map(COMMANDS.map((spec) => [spec.name, spec]));
export const COMMAND_NAMES = COMMANDS.map((spec) => spec.name);

/** Top-level usage text printed for `docaxioms --help`. */
export function formatUsage() {
  const lines = ["usage:"];
  for (const spec of COMMANDS) {
    for (const line of spec.usage) lines.push(`  ${line}`);
    for (const note of spec.notes ?? []) lines.push(`    ${note}`);
  }
  return lines.join("\n");
}

/** Per-command help text printed for `docaxioms <command> --help`. */
export function formatCommandHelp(name) {
  const spec = COMMAND_MAP.get(name);
  if (!spec) throw new Error(formatUsage());
  const lines = [
    `docaxioms ${spec.name} — ${spec.summary}`,
    "",
    "usage:",
    ...spec.usage.map((line) => `  ${line}`),
  ];
  for (const note of spec.notes ?? []) lines.push(`    ${note}`);
  const entries = Object.entries(spec.options);
  if (entries.length) {
    lines.push("", "options:");
    const formatted = entries.map(([optName, opt]) => {
      const flag = opt.short ? `-${opt.short}, --${optName}` : `--${optName}`;
      const label = opt.arg ? `${flag} ${opt.arg}` : flag;
      return [label, opt.description ?? ""];
    });
    const width = Math.max(...formatted.map(([label]) => label.length));
    for (const [label, desc] of formatted) {
      lines.push(`  ${label.padEnd(width)}  ${desc}`);
    }
  }
  return lines.join("\n");
}

const commandUsageError = (spec, detail) => {
  const head = ["usage:", ...spec.usage.map((line) => `  ${line}`)].join("\n");
  return new Error(detail ? `${head}\n${detail}` : head);
};

/**
 * Parses `args` for `name` using its declarative spec.
 * Returns `{ help: true }` for `-h`/`--help`; otherwise returns `{ help: false, values, positionals }`.
 */
export function parseCommand(name, args) {
  const spec = COMMAND_MAP.get(name);
  if (!spec) throw new Error(formatUsage());

  const parseOptions = Object.fromEntries(
    Object.entries(spec.options).map(([optName, opt]) => [
      optName,
      {
        type: opt.type,
        ...(opt.short !== undefined && { short: opt.short }),
        ...(opt.multiple !== undefined && { multiple: opt.multiple }),
        ...(opt.default !== undefined && { default: opt.default }),
      },
    ]),
  );

  let parsed;
  try {
    parsed = parseArgs({ args, options: parseOptions, strict: true, allowPositionals: true });
  } catch (error) {
    if (error?.code === "ERR_PARSE_ARGS_UNKNOWN_OPTION") {
      const match = /Unknown option '([^']+)'/.exec(error.message);
      const flag = match?.[1];
      if (name === "update" && ["--docs", "--core", "--mode", "-d", "--defaults"].includes(flag)) {
        throw new Error(`${error.message} (--docs, --core, --mode and -d are only for init)`);
      }
      if (name === "init" && flag === "--accept-axioms") {
        throw new Error(`${error.message} (--accept-axioms is only for update)`);
      }
    }
    throw error;
  }

  const { values, positionals } = parsed;
  if (values.help) return { help: true, values, positionals };

  if (positionals.length < spec.minPositionals) {
    throw commandUsageError(spec, spec.positionalArg ? `missing required argument ${spec.positionalArg}` : undefined);
  }
  if (positionals.length > spec.maxPositionals) {
    const extra = positionals.slice(spec.maxPositionals).join(" ");
    throw commandUsageError(spec, `unexpected argument: ${extra}`);
  }
  if (spec.positionalChoices && positionals.length > 0 && !spec.positionalChoices.includes(positionals[0])) {
    throw commandUsageError(spec, `unknown ${spec.name} argument "${positionals[0]}": expected one of ${spec.positionalChoices.join(", ")}`);
  }

  return { help: false, values, positionals };
}

// --- Static shell completion generators ---------------------------------------------------------------------------

const zshEscapeSingle = (text) => text.replace(/'/g, "'\\''");
const zshDesc = (text) => zshEscapeSingle(text.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/\[/g, "\\[").replace(/\]/g, "\\]"));
const fishEscapeSingle = (text) => text.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

function zshActionFor(opt) {
  if (opt.choices?.length) return `:(${opt.choices.join(" ")})`;
  if (opt.kind === "dir") return ":_files -/";
  if (opt.kind === "doc") return ':_files -g "*.md"';
  return ": ";
}

function zshOptionSpecs(spec) {
  const lines = [];
  for (const [optName, opt] of Object.entries(spec.options)) {
    const desc = zshDesc(opt.description ?? optName);
    const repeat = opt.multiple ? "*" : "";
    const arg = opt.type === "string" ? `:${zshDesc((opt.arg ?? optName).replace(/[<>]/g, ""))}${zshActionFor(opt)}` : "";
    if (opt.short) {
      if (repeat) {
        lines.push(`'${repeat}-${opt.short}[${desc}]${arg}'`);
        lines.push(`'${repeat}--${optName}[${desc}]${arg}'`);
      } else {
        lines.push(`'(-${opt.short} --${optName})'{-${opt.short},--${optName}}'[${desc}]${arg}'`);
      }
    } else {
      lines.push(`'${repeat}--${optName}[${desc}]${arg}'`);
    }
  }
  if (spec.maxPositionals > 0) {
    const posLabel = zshDesc((spec.positionalArg ?? "arg").replace(/[\[\]<>]/g, ""));
    if (spec.positionalChoices?.length) {
      lines.push(`'1:${posLabel}:(${spec.positionalChoices.join(" ")})'`);
    } else if (spec.positionalKind === "dir") {
      lines.push(`'1:${posLabel}:_files -/'`);
    } else if (spec.positionalKind === "doc") {
      lines.push(`'1:${posLabel}:_files -g "*.md"'`);
    }
  }
  return lines;
}

function zshCompletion() {
  const commandEntries = COMMANDS.map(
    (spec) => `    '${spec.name}:${zshDesc(spec.summary)}'`,
  ).join("\n");

  const cases = COMMANDS.map((spec) => {
    const opts = zshOptionSpecs(spec).map((line) => `            ${line}`).join(" \\\n");
    return `        ${spec.name})\n          _arguments \\\n${opts}\n          ;;`;
  }).join("\n");

  return `#compdef docaxioms

# Static zsh completion for docaxioms.
# Load in ~/.zshrc: eval "$(npx --no-install docaxioms completion zsh)"

_docaxioms() {
  local context state state_descr line
  typeset -A opt_args

  local -a commands
  commands=(
${commandEntries}
  )

  _arguments -C \\
    '(-h --help)'{-h,--help}'[Show usage]' \\
    '1:command:->command' \\
    '*::arg:->args'

  case "$state" in
    command)
      _describe -t commands 'docaxioms command' commands
      ;;
    args)
      case "$words[1]" in
${cases}
      esac
      ;;
  esac
}

if (( $+functions[compdef] )); then
  compdef _docaxioms docaxioms
fi
`;
}

function bashCompletion() {
  const allCmds = COMMAND_NAMES.join(" ");
  const cmdPattern = COMMAND_NAMES.join("|");

  const cases = COMMANDS.map((spec) => {
    const flagWords = Object.entries(spec.options)
      .flatMap(([optName, opt]) => (opt.short ? [`-${opt.short}`, `--${optName}`] : [`--${optName}`]))
      .join(" ");

    const prevBranches = [];
    for (const [optName, opt] of Object.entries(spec.options)) {
      if (opt.type !== "string") continue;
      const pattern = opt.short ? `-${opt.short}|--${optName}` : `--${optName}`;
      if (opt.choices?.length) {
        prevBranches.push(
          `        ${pattern})\n          COMPREPLY=( $(compgen -W "${opt.choices.join(" ")}" -- "$cur") )\n          return 0\n          ;;`,
        );
      } else if (opt.kind === "dir") {
        prevBranches.push(
          `        ${pattern})\n          compopt -o filenames 2>/dev/null\n          COMPREPLY=( $(compgen -d -- "$cur") )\n          return 0\n          ;;`,
        );
      } else if (opt.kind === "doc") {
        prevBranches.push(
          `        ${pattern})\n          compopt -o filenames 2>/dev/null\n          COMPREPLY=( $(compgen -f -X '!*.md' -- "$cur") $(compgen -d -- "$cur") )\n          return 0\n          ;;`,
        );
      }
    }

    const prevBlock = prevBranches.length
      ? `      case "$prev" in\n${prevBranches.join("\n")}\n      esac\n`
      : "";

    let positionalBlock = "";
    if (spec.positionalChoices?.length) {
      positionalBlock = `      if [[ "$cur" == -* ]]; then\n        COMPREPLY=( $(compgen -W "${flagWords}" -- "$cur") )\n      else\n        COMPREPLY=( $(compgen -W "${spec.positionalChoices.join(" ")}" -- "$cur") )\n      fi`;
    } else if (spec.positionalKind === "dir") {
      positionalBlock = `      if [[ "$cur" == -* ]]; then\n        COMPREPLY=( $(compgen -W "${flagWords}" -- "$cur") )\n      else\n        compopt -o filenames 2>/dev/null\n        COMPREPLY=( $(compgen -d -- "$cur") )\n      fi`;
    } else if (spec.positionalKind === "doc") {
      positionalBlock = `      if [[ "$cur" == -* ]]; then\n        COMPREPLY=( $(compgen -W "${flagWords}" -- "$cur") )\n      else\n        compopt -o filenames 2>/dev/null\n        COMPREPLY=( $(compgen -f -X '!*.md' -- "$cur") $(compgen -d -- "$cur") )\n      fi`;
    } else {
      positionalBlock = `      COMPREPLY=( $(compgen -W "${flagWords}" -- "$cur") )`;
    }

    return `    ${spec.name})\n${prevBlock}${positionalBlock}\n      ;;`;
  }).join("\n");

  return `# Static bash completion for docaxioms.
# Load in ~/.bashrc: eval "$(npx --no-install docaxioms completion bash)"

_docaxioms_completions() {
  local cur prev cmd i
  COMPREPLY=()
  cur="\${COMP_WORDS[COMP_CWORD]}"
  prev="\${COMP_WORDS[COMP_CWORD-1]}"

  local commands="${allCmds}"
  cmd=""
  for (( i = 1; i < COMP_CWORD; i++ )); do
    case "\${COMP_WORDS[i]}" in
      ${cmdPattern})
        cmd="\${COMP_WORDS[i]}"
        break
        ;;
    esac
  done

  if [[ -z "$cmd" ]]; then
    if [[ "$cur" == -* ]]; then
      COMPREPLY=( $(compgen -W "-h --help" -- "$cur") )
    else
      COMPREPLY=( $(compgen -W "$commands" -- "$cur") )
    fi
    return 0
  fi

  case "$cmd" in
${cases}
  esac
}

complete -F _docaxioms_completions docaxioms
`;
}

function fishCompletion() {
  const allCmds = COMMAND_NAMES.join(" ");
  const lines = [
    "# Static fish completion for docaxioms.",
    "# Load in ~/.config/fish/config.fish: npx --no-install docaxioms completion fish | source",
    "",
    "complete -c docaxioms -f",
    "",
    "function __docaxioms_no_subcommand",
    `  not __fish_seen_subcommand_from ${allCmds}`,
    "end",
    "",
    `complete -c docaxioms -n '__docaxioms_no_subcommand' -s h -l help -d 'Show usage'`,
  ];

  for (const spec of COMMANDS) {
    lines.push(
      `complete -c docaxioms -n '__docaxioms_no_subcommand' -a '${spec.name}' -d '${fishEscapeSingle(spec.summary)}'`,
    );
  }

  for (const spec of COMMANDS) {
    const flagList = Object.entries(spec.options)
      .flatMap(([optName, opt]) => (opt.short ? [`-${opt.short}`, `--${optName}`] : [`--${optName}`]))
      .join(" ");
    lines.push("", `# ${spec.name}: ${flagList}`);
    const cond = `__fish_seen_subcommand_from ${spec.name}`;
    for (const [optName, opt] of Object.entries(spec.options)) {
      const shortPart = opt.short ? ` -s ${opt.short}` : "";
      const desc = fishEscapeSingle(opt.description ?? optName);
      if (opt.type === "string") {
        if (opt.choices?.length) {
          lines.push(`complete -c docaxioms -n '${cond}'${shortPart} -l ${optName} -r -f -a '${opt.choices.join(" ")}' -d '${desc}'`);
        } else if (opt.kind === "dir") {
          lines.push(`complete -c docaxioms -n '${cond}'${shortPart} -l ${optName} -r -F -a '(__fish_complete_directories)' -d '${desc}'`);
        } else if (opt.kind === "doc") {
          lines.push(`complete -c docaxioms -n '${cond}'${shortPart} -l ${optName} -r -F -a '(__fish_complete_suffix .md)' -d '${desc}'`);
        } else {
          lines.push(`complete -c docaxioms -n '${cond}'${shortPart} -l ${optName} -r -d '${desc}'`);
        }
      } else {
        lines.push(`complete -c docaxioms -n '${cond}'${shortPart} -l ${optName} -d '${desc}'`);
      }
    }
    if (spec.positionalChoices?.length) {
      lines.push(`complete -c docaxioms -n '${cond}' -f -a '${spec.positionalChoices.join(" ")}'`);
    } else if (spec.positionalKind === "dir") {
      lines.push(`complete -c docaxioms -n '${cond}' -F -a '(__fish_complete_directories)'`);
    } else if (spec.positionalKind === "doc") {
      lines.push(`complete -c docaxioms -n '${cond}' -F -a '(__fish_complete_suffix .md)'`);
    }
  }

  lines.push("");
  return lines.join("\n");
}

/** Generates a static shell completion script for `zsh`, `bash`, or `fish`. */
export function completionScript(shell) {
  if (shell === "zsh") return zshCompletion();
  if (shell === "bash") return bashCompletion();
  if (shell === "fish") return fishCompletion();
  throw new Error(`unknown shell "${shell}": expected one of ${SHELLS.join(", ")}`);
}
