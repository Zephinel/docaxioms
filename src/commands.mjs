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
      report: { type: "boolean", default: false, conflicts: ["hook"], description: "Exit 0 on findings; still exits 1 if a check could not run" },
      "strict-aids": { type: "boolean", default: false, conflicts: ["hook"], description: "Also exit 1 when a review aid has findings" },
      "require-base": { type: "boolean", default: false, conflicts: ["hook"], description: "Also exit 1 when a comparison base commit is missing" },
      json: { type: "boolean", default: false, conflicts: ["hook"], description: "Print check results as JSON" },
      hook: { type: "boolean", default: false, conflicts: ["report", "strict-aids", "require-base", "json"], description: "Run as an agent end-of-turn hook" },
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
    positionalKind: "project-doc",
    options: {
      root: ROOT_OPTION,
      successor: { type: "string", arg: "<doc[#anchor]>", kind: "project-doc", description: "Document (and optional anchor) that replaces this one" },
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
      file: { type: "string", multiple: true, default: [], arg: "<doc>", kind: "project-doc", description: "Refresh every pin in this document (repeatable)" },
      pin: { type: "string", multiple: true, default: [], arg: "<doc>:<line>", kind: "project-doc", description: "Refresh every pin on this document line (repeatable)" },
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
      "docaxioms impact --path <file> [--path <file>...] [--root <dir>] [--json]",
    ],
    minPositionals: 0,
    maxPositionals: 0,
    options: {
      root: ROOT_OPTION,
      base: { type: "string", arg: "<ref>", description: "Git ref to compare with instead of the profile base" },
      path: { type: "string", multiple: true, default: [], arg: "<file>", description: "List what describes this file, before changing it (repeatable)" },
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
      docs: { type: "string", arg: "<folder>", kind: "project-dir", description: "Documents folder inside the project (default: docs)" },
      core: { type: "string", arg: "<folder>", kind: "project-dir", description: "Pinned rules folder inside the project (default: docaxioms)" },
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
      "docaxioms hooks  [--root <dir>] [--git] [--agent <name|all>...]",
      "docaxioms hooks  -i [--root <dir>]",
      "docaxioms hooks  --print <claude-code|codex|agy|pi|opencode>",
    ],
    minPositionals: 0,
    maxPositionals: 0,
    options: {
      root: { type: "string", arg: "<dir>", kind: "dir", description: "Project folder (default: .)" },
      git: { type: "boolean", default: false, description: "Install Git pre-commit and pre-push hooks" },
      agent: { type: "string", multiple: true, default: [], arg: "<name|all>", choices: [...AGENT_HOOK_NAMES, "all"], description: "Install coding-agent hooks (comma-separated or repeatable; or all)" },
      interactive: { type: "boolean", short: "i", default: false, description: "Choose Git and coding-agent hooks interactively" },
      print: { type: "string", noDuplicate: true, arg: "<agent>", choices: AGENT_HOOK_NAMES, description: "Print a packaged coding-agent hook file to stdout" },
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
    parsed = parseArgs({ args, options: parseOptions, strict: true, allowPositionals: true, tokens: true });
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

  const { values, positionals, tokens } = parsed;
  if (values.help) return { help: true, values, positionals };

  const seenOptions = new Set();
  for (const token of tokens) {
    if (token.kind !== "option") continue;
    if (!spec.options[token.name]?.noDuplicate) continue;
    if (seenOptions.has(token.name)) {
      throw new Error(`--${token.name} may only be given once`);
    }
    seenOptions.add(token.name);
  }

  if (name === "check" && values.hook && (values.report || values["strict-aids"] || values["require-base"] || values.json)) {
    throw new Error("--hook cannot be combined with --report, --strict-aids, --require-base or --json");
  }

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
  if (opt.kind === "project-dir") return ":_docaxioms_project_dirs";
  if (opt.kind === "project-doc") return ":_docaxioms_project_docs";
  if (opt.kind === "doc") return ':_files -g "*.md"';
  return ": ";
}

function zshOptionSpecs(spec) {
  const lines = [];
  for (const [optName, opt] of Object.entries(spec.options)) {
    const desc = zshDesc(opt.description ?? optName);
    const repeat = opt.multiple ? "*" : "";
    const arg = opt.type === "string" ? `:${zshDesc((opt.arg ?? optName).replace(/[<>]/g, ""))}${zshActionFor(opt)}` : "";
    const conflictFlags = (opt.conflicts ?? []).map((c) => `--${c}`);
    if (opt.short) {
      if (repeat) {
        const excl = conflictFlags.length ? `(${conflictFlags.join(" ")})` : "";
        lines.push(`'${excl}${repeat}-${opt.short}[${desc}]${arg}'`);
        lines.push(`'${excl}${repeat}--${optName}[${desc}]${arg}'`);
      } else {
        const excl = [`-${opt.short}`, `--${optName}`, ...conflictFlags].join(" ");
        lines.push(`'(${excl})'{-${opt.short},--${optName}}'[${desc}]${arg}'`);
      }
    } else {
      const excl = conflictFlags.length ? `(${conflictFlags.join(" ")})` : "";
      lines.push(`'${excl}${repeat}--${optName}[${desc}]${arg}'`);
    }
  }
  if (spec.maxPositionals > 0) {
    const posLabel = zshDesc((spec.positionalArg ?? "arg").replace(/[\[\]<>]/g, ""));
    if (spec.positionalChoices?.length) {
      lines.push(`'1:${posLabel}:(${spec.positionalChoices.join(" ")})'`);
    } else if (spec.positionalKind === "dir") {
      lines.push(`'1:${posLabel}:_files -/'`);
    } else if (spec.positionalKind === "project-dir") {
      lines.push(`'1:${posLabel}:_docaxioms_project_dirs'`);
    } else if (spec.positionalKind === "project-doc") {
      lines.push(`'1:${posLabel}:_docaxioms_project_docs'`);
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
# Generate once from a trusted project checkout (re-run after upgrading docaxioms):
#   mkdir -p ~/.zsh/completions && npx --no-install docaxioms completion zsh > ~/.zsh/completions/_docaxioms
# Then add to ~/.zshrc before compinit:
#   fpath=(~/.zsh/completions $fpath)

_docaxioms_unquote_literal() {
  local _val="$1"
  if [[ -n "$_val" && ! -d "$_val" && "$_val" == \\'*\\' ]]; then
    local _unq="\${_val#\\'}"
    _unq="\${_unq%\\'}"
    if [[ "$_unq" != *"'"* ]]; then
      _val="$_unq"
    fi
  fi
  REPLY="$_val"
}

_docaxioms_find_root() {
  local _i _tok _root="."
  for (( _i = 2; _i <= $#words; _i++ )); do
    (( _i == CURRENT )) && continue
    _tok="$words[_i]"
    case "$_tok" in
      --root)
        if (( _i + 1 <= $#words && _i + 1 != CURRENT )); then
          _root="$words[_i+1]"
          (( _i++ ))
        else
          _root=""
        fi
        ;;
      --root=*)
        _root="\${_tok#--root=}"
        ;;
    esac
  done
  _docaxioms_unquote_literal "$_root"
}

_docaxioms_find_init_project() {
  local _i _tok _after_dd=0
  REPLY=""
  for (( _i = 2; _i <= $#words; _i++ )); do
    (( _i == CURRENT )) && continue
    _tok="$words[_i]"
    if (( _after_dd )); then
      _docaxioms_unquote_literal "$_tok"
      return 0
    fi
    case "$_tok" in
      --) _after_dd=1 ;;
      --mode|--docs|--core) (( _i++ )) ;;
      --mode=*|--docs=*|--core=*|-d|--defaults|-h|--help) ;;
      -*) ;;
      *)
        _docaxioms_unquote_literal "$_tok"
        return 0
        ;;
    esac
  done
}

_docaxioms_project_dirs() {
  local REPLY=""
  if [[ "$words[1]" == "init" ]]; then
    _docaxioms_find_init_project
  else
    _docaxioms_find_root
  fi
  [[ -n "$REPLY" && -d "$REPLY" ]] || return 1
  _files -W "$REPLY" -/
}

_docaxioms_project_docs() {
  local REPLY=""
  _docaxioms_find_root
  [[ -n "$REPLY" && -d "$REPLY" ]] || return 1
  _files -W "$REPLY" -g '*.md'
}

_docaxioms() {
  local context state state_descr line
  typeset -A opt_args

  local -a _docaxioms_cmds
  _docaxioms_cmds=(
${commandEntries}
  )

  _arguments -C \\
    '(-h --help)'{-h,--help}'[Show usage]' \\
    '1:command:->command' \\
    '*::arg:->args'

  case "$state" in
    command)
      _describe -t commands 'docaxioms command' _docaxioms_cmds
      ;;
    args)
      case "$words[1]" in
${cases}
      esac
      ;;
  esac
}

if [[ "$funcstack[1]" == "_docaxioms" ]]; then
  _docaxioms "$@"
elif (( $+functions[compdef] )); then
  compdef _docaxioms docaxioms
fi
`;
}

function bashFlagsBlock(spec) {
  const entries = Object.entries(spec.options);
  const hasConflicts = entries.some(([, opt]) => opt.conflicts?.length);
  if (!hasConflicts) {
    const flagWords = entries
      .flatMap(([optName, opt]) => (opt.short ? [`-${opt.short}`, `--${optName}`] : [`--${optName}`]))
      .join(" ");
    return `_docaxioms_comp_words "${flagWords}" "$cur"`;
  }
  const lines = ['local _flags=""'];
  for (const [optName, opt] of entries) {
    const tokens = opt.short ? `-${opt.short} --${optName}` : `--${optName}`;
    if (opt.conflicts?.length) {
      const checks = opt.conflicts.map((c) => `--${c}`).join(" ");
      lines.push(`if ! _docaxioms_has_word "$cmd_end" ${checks}; then _flags="$_flags ${tokens}"; fi`);
    } else {
      lines.push(`_flags="$_flags ${tokens}"`);
    }
  }
  lines.push('_docaxioms_comp_words "$_flags" "$cur"');
  return lines.join("\n      ");
}

function bashCompletion() {
  const allCmds = COMMAND_NAMES.join(" ");
  const cmdPattern = COMMAND_NAMES.join("|");

  const cases = COMMANDS.map((spec) => {
    const flagExpr = bashFlagsBlock(spec);
    const rootFinder = spec.name === "init" ? "_docaxioms_find_init_project" : "_docaxioms_find_root";

    const prevBranches = [];
    for (const [optName, opt] of Object.entries(spec.options)) {
      if (opt.type !== "string") continue;
      const pattern = opt.short ? `-${opt.short}|--${optName}` : `--${optName}`;
      if (opt.choices?.length) {
        prevBranches.push(
          `        ${pattern})\n          _docaxioms_comp_words "${opt.choices.join(" ")}" "$cur"\n          return 0\n          ;;`,
        );
      } else if (opt.kind === "dir") {
        prevBranches.push(
          `        ${pattern})\n          _docaxioms_comp_dirs "$cur"\n          return 0\n          ;;`,
        );
      } else if (opt.kind === "project-dir") {
        prevBranches.push(
          `        ${pattern})\n          _docaxioms_comp_project_dirs "$(${rootFinder} "$cmd_end")" "$cur"\n          return 0\n          ;;`,
        );
      } else if (opt.kind === "project-doc") {
        prevBranches.push(
          `        ${pattern})\n          _docaxioms_comp_project_docs "$(_docaxioms_find_root "$cmd_end")" "$cur"\n          return 0\n          ;;`,
        );
      } else if (opt.kind === "doc") {
        prevBranches.push(
          `        ${pattern})\n          _docaxioms_comp_project_docs "." "$cur"\n          return 0\n          ;;`,
        );
      }
    }

    const prevBlock = prevBranches.length
      ? `      case "$prev" in\n${prevBranches.join("\n")}\n      esac\n`
      : "";

    let positionalBlock = "";
    if (spec.positionalChoices?.length) {
      positionalBlock = `      if [[ "$cur" == -* ]]; then\n        ${flagExpr}\n      else\n        _docaxioms_comp_words "${spec.positionalChoices.join(" ")}" "$cur"\n      fi`;
    } else if (spec.positionalKind === "dir") {
      positionalBlock = `      if [[ "$cur" == -* ]]; then\n        ${flagExpr}\n      else\n        _docaxioms_comp_dirs "$cur"\n      fi`;
    } else if (spec.positionalKind === "project-dir") {
      positionalBlock = `      if [[ "$cur" == -* ]]; then\n        ${flagExpr}\n      else\n        _docaxioms_comp_project_dirs "$(${rootFinder} "$cmd_end")" "$cur"\n      fi`;
    } else if (spec.positionalKind === "project-doc") {
      positionalBlock = `      if [[ "$cur" == -* ]]; then\n        ${flagExpr}\n      else\n        _docaxioms_comp_project_docs "$(_docaxioms_find_root "$cmd_end")" "$cur"\n      fi`;
    } else if (spec.positionalKind === "doc") {
      positionalBlock = `      if [[ "$cur" == -* ]]; then\n        ${flagExpr}\n      else\n        _docaxioms_comp_project_docs "." "$cur"\n      fi`;
    } else {
      positionalBlock = `      ${flagExpr}`;
    }

    return `    ${spec.name})\n${prevBlock}${positionalBlock}\n      ;;`;
  }).join("\n");

  return `# Static bash completion for docaxioms.
# Generate once from a trusted project checkout (re-run after upgrading docaxioms):
#   mkdir -p ~/.local/share/bash-completion/completions && npx --no-install docaxioms completion bash > ~/.local/share/bash-completion/completions/docaxioms

_docaxioms_add_lines() {
  local _item
  while IFS= read -r _item; do
    [[ -n "$_item" ]] && COMPREPLY+=("$_item")
  done
}

_docaxioms_comp_words() {
  local _words="$1"
  local _cur="$2"
  _docaxioms_add_lines < <(compgen -W "$_words" -- "$_cur")
}

_docaxioms_comp_dirs() {
  local _cur="$1"
  compopt -o filenames 2>/dev/null
  _docaxioms_add_lines < <(compgen -d -- "$_cur")
}

_docaxioms_unquote_literal() {
  local _val="$1"
  if [[ -n "$_val" && ! -d "$_val" && "$_val" == \\'*\\' ]]; then
    local _unq="\${_val#\\'}"
    _unq="\${_unq%\\'}"
    if [[ "$_unq" != *"'"* ]]; then
      _val="$_unq"
    fi
  fi
  printf '%s' "$_val"
}

_docaxioms_find_root() {
  local _start="$1"
  local _i _tok _root="."
  for (( _i = _start; _i < \${#COMP_WORDS[@]}; _i++ )); do
    (( _i == COMP_CWORD )) && continue
    _tok="\${COMP_WORDS[_i]}"
    case "$_tok" in
      --root)
        if (( _i + 1 < \${#COMP_WORDS[@]} && _i + 1 != COMP_CWORD )); then
          _root="\${COMP_WORDS[_i+1]}"
          (( _i++ ))
        else
          _root=""
        fi
        ;;
      --root=*)
        _root="\${_tok#--root=}"
        ;;
    esac
  done
  _docaxioms_unquote_literal "$_root"
}

_docaxioms_find_init_project() {
  local _start="$1"
  local _i _tok _after_dd=0
  for (( _i = _start; _i < \${#COMP_WORDS[@]}; _i++ )); do
    (( _i == COMP_CWORD )) && continue
    _tok="\${COMP_WORDS[_i]}"
    if (( _after_dd )); then
      _docaxioms_unquote_literal "$_tok"
      return 0
    fi
    case "$_tok" in
      --) _after_dd=1 ;;
      --mode|--docs|--core) (( _i++ )) ;;
      --mode=*|--docs=*|--core=*|-d|--defaults|-h|--help) ;;
      -*) ;;
      *)
        _docaxioms_unquote_literal "$_tok"
        return 0
        ;;
    esac
  done
}

_docaxioms_has_word() {
  local _start="$1"
  shift
  local _i _w
  for (( _i = _start; _i < \${#COMP_WORDS[@]}; _i++ )); do
    (( _i == COMP_CWORD )) && continue
    for _w in "$@"; do
      [[ "\${COMP_WORDS[_i]}" == "$_w" ]] && return 0
    done
  done
  return 1
}

_docaxioms_comp_project_dirs() {
  local _root="$1"
  local _cur="$2"
  [[ -n "$_root" && -d "$_root" ]] || return 0
  compopt -o filenames 2>/dev/null
  _docaxioms_add_lines < <(
    cd -- "$_root" 2>/dev/null || exit 0
    compgen -d -- "$_cur"
  )
}

_docaxioms_comp_project_docs() {
  local _root="$1"
  local _cur="$2"
  [[ -n "$_root" && -d "$_root" ]] || return 0
  compopt -o filenames 2>/dev/null
  _docaxioms_add_lines < <(
    cd -- "$_root" 2>/dev/null || exit 0
    local _entry
    while IFS= read -r _entry; do
      [[ -n "$_entry" && ! -d "$_entry" ]] && printf '%s\\n' "$_entry"
    done < <(compgen -f -X '!*.md' -- "$_cur")
    compgen -d -- "$_cur"
  )
}

_docaxioms_completions() {
  local cur prev cmd cmd_end i
  COMPREPLY=()
  cur="\${COMP_WORDS[COMP_CWORD]}"
  prev="\${COMP_WORDS[COMP_CWORD-1]}"

  local _docaxioms_cmds="${allCmds}"
  cmd=""
  cmd_end=1
  for (( i = 1; i < COMP_CWORD; i++ )); do
    case "\${COMP_WORDS[i]}" in
      ${cmdPattern})
        cmd="\${COMP_WORDS[i]}"
        cmd_end=$(( i + 1 ))
        break
        ;;
    esac
  done

  if [[ -z "$cmd" ]]; then
    if [[ "$cur" == -* ]]; then
      _docaxioms_comp_words "-h --help" "$cur"
    else
      _docaxioms_comp_words "$_docaxioms_cmds" "$cur"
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
    "# Generate once from a trusted project checkout (re-run after upgrading docaxioms):",
    "#   mkdir -p ~/.config/fish/completions && npx --no-install docaxioms completion fish > ~/.config/fish/completions/docaxioms.fish",
    "",
    "complete -c docaxioms -f",
    "",
    "function __docaxioms_no_subcommand",
    `  not __fish_seen_subcommand_from ${allCmds}`,
    "end",
    "",
    "function __docaxioms_find_root",
    "  set -l tokens (commandline -opc)",
    '  set -l root "."',
    "  set -l n (count $tokens)",
    "  set -l i 2",
    "  while test $i -le $n",
    `    if contains -- "$tokens[$i]" ${allCmds}`,
    "      set i (math $i + 1)",
    "      break",
    "    end",
    "    set i (math $i + 1)",
    "  end",
    "  while test $i -le $n",
    '    set -l tok "$tokens[$i]"',
    '    if test "$tok" = "--root"',
    "      set i (math $i + 1)",
    "      if test $i -le $n",
    '        set root "$tokens[$i]"',
    "      else",
    '        set root ""',
    "      end",
    "    else if string match -q -- '--root=*' \"$tok\"",
    "      set root (string replace -- '--root=' '' \"$tok\")",
    "    end",
    "    set i (math $i + 1)",
    "  end",
    '  printf \'%s\\n\' "$root"',
    "end",
    "",
    "function __docaxioms_find_init_project",
    "  set -l tokens (commandline -opc)",
    "  set -l n (count $tokens)",
    "  set -l i 2",
    "  while test $i -le $n",
    '    if test "$tokens[$i]" = "init"',
    "      set i (math $i + 1)",
    "      break",
    "    end",
    "    set i (math $i + 1)",
    "  end",
    "  set -l after_dd 0",
    "  while test $i -le $n",
    '    set -l tok "$tokens[$i]"',
    "    if test $after_dd -eq 1",
    '      printf \'%s\\n\' "$tok"',
    "      return 0",
    "    end",
    '    switch "$tok"',
    "      case '--'",
    "        set after_dd 1",
    "      case '--mode' '--docs' '--core'",
    "        set i (math $i + 1)",
    "      case '--mode=*' '--docs=*' '--core=*' '-d' '--defaults' '-h' '--help'",
    "      case '-*'",
    "      case '*'",
    '        printf \'%s\\n\' "$tok"',
    "        return 0",
    "    end",
    "    set i (math $i + 1)",
    "  end",
    "  return 1",
    "end",
    "",
    "function __docaxioms_complete_project_dirs",
    '  set -l root ""',
    "  if __fish_seen_subcommand_from init",
    "    set root (__docaxioms_find_init_project)",
    "  else",
    "    set root (__docaxioms_find_root)",
    "  end",
    '  test -n "$root"; and test -d "$root"; or return 0',
    '  set -l prev_dir "$PWD"',
    '  builtin cd -- "$root" 2>/dev/null; or return 0',
    "  __fish_complete_directories",
    '  builtin cd -- "$prev_dir" 2>/dev/null',
    "end",
    "",
    "function __docaxioms_complete_project_docs",
    "  set -l root (__docaxioms_find_root)",
    '  test -n "$root"; and test -d "$root"; or return 0',
    '  set -l prev_dir "$PWD"',
    '  builtin cd -- "$root" 2>/dev/null; or return 0',
    "  __fish_complete_suffix .md",
    "  __fish_complete_directories",
    '  builtin cd -- "$prev_dir" 2>/dev/null',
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
    const baseCond = `__fish_seen_subcommand_from ${spec.name}`;
    for (const [optName, opt] of Object.entries(spec.options)) {
      const shortPart = opt.short ? ` -s ${opt.short}` : "";
      const desc = fishEscapeSingle(opt.description ?? optName);
      const cond = opt.conflicts?.length
        ? `${baseCond}; and not __fish_seen_argument ${opt.conflicts.map((c) => `-l ${c}`).join(" ")}`
        : baseCond;
      if (opt.type === "string") {
        if (opt.choices?.length) {
          lines.push(`complete -c docaxioms -n '${cond}'${shortPart} -l ${optName} -r -f -a '${opt.choices.join(" ")}' -d '${desc}'`);
        } else if (opt.kind === "dir") {
          lines.push(`complete -c docaxioms -n '${cond}'${shortPart} -l ${optName} -r -f -a '(__fish_complete_directories)' -d '${desc}'`);
        } else if (opt.kind === "project-dir") {
          lines.push(`complete -c docaxioms -n '${cond}'${shortPart} -l ${optName} -r -f -a '(__docaxioms_complete_project_dirs)' -d '${desc}'`);
        } else if (opt.kind === "project-doc") {
          lines.push(`complete -c docaxioms -n '${cond}'${shortPart} -l ${optName} -r -f -a '(__docaxioms_complete_project_docs)' -d '${desc}'`);
        } else if (opt.kind === "doc") {
          lines.push(`complete -c docaxioms -n '${cond}'${shortPart} -l ${optName} -r -f -a '(__fish_complete_suffix .md)' -d '${desc}'`);
        } else {
          lines.push(`complete -c docaxioms -n '${cond}'${shortPart} -l ${optName} -r -f -d '${desc}'`);
        }
      } else {
        lines.push(`complete -c docaxioms -n '${cond}'${shortPart} -l ${optName} -f -d '${desc}'`);
      }
    }
    if (spec.positionalChoices?.length) {
      lines.push(`complete -c docaxioms -n '${baseCond}' -f -a '${spec.positionalChoices.join(" ")}'`);
    } else if (spec.positionalKind === "dir") {
      lines.push(`complete -c docaxioms -n '${baseCond}' -f -a '(__fish_complete_directories)'`);
    } else if (spec.positionalKind === "project-dir") {
      lines.push(`complete -c docaxioms -n '${baseCond}' -f -a '(__docaxioms_complete_project_dirs)'`);
    } else if (spec.positionalKind === "project-doc") {
      lines.push(`complete -c docaxioms -n '${baseCond}' -f -a '(__docaxioms_complete_project_docs)'`);
    } else if (spec.positionalKind === "doc") {
      lines.push(`complete -c docaxioms -n '${baseCond}' -f -a '(__fish_complete_suffix .md)'`);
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
