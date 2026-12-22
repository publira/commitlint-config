# @publira/commitlint-plugin-agent-disclosure

The [commitlint](https://commitlint.js.org/) rule `publira/agent-disclosure`. When a coding agent runs `git commit`, the message needs an `Assisted-by` trailer for that agent:

```text
Assisted-by: Claude Code:claude-opus-5-6
```

A trailer for another agent does not replace it. The rule does not check the model ID, because no agent passes it to Git. The error shows the `--trailer` argument to add. The hook stops Git before the commit exists, so the same command can be run again with that argument.

`always` and `never` have the same effect.

[`@publira/commitlint-config`](https://github.com/publira/commitlint-config/tree/main/packages/commitlint-config#readme) depends on this package and enables the rule, so repositories that extend the preset do not install it themselves.

## Local mode

The rule does nothing unless the environment variable `PUBLIRA_LOCAL_COMMIT` is `1`. Set it only for the commitlint command in a `commit-msg` hook:

```sh
PUBLIRA_LOCAL_COMMIT=1 pnpm exec commitlint --edit "$1"
```

A rule sees a message, but not whether the commit is being made or already exists. Without the variable, an agent that checks a range of commits would be taken for the author of all of them.

## Recognized agents

An agent is recognized by a variable that it sets on the shell commands it runs. Git passes the variable on to the hook.

| Agent | Marker | Accepted names, in any case | Checked with |
| --- | --- | --- | --- |
| Claude Code | `CLAUDE_CODE_SESSION_ID` is not empty | `Claude Code` | A hook run by 2.1.354 |
| Codex CLI | `CODEX_THREAD_ID` is not empty | `Codex CLI`, `Codex` | A hook run by 0.178.0, with and without its sandbox |
| Grok Build | `GROK_AGENT` is `1` | `Grok Build`, `Grok Build CLI`, `Grok` | Hooks run by 0.2.118, 1.0.34, 1.0.92 and 1.0.115 |
| Agents Window, formerly Cursor | `CURSOR_AGENT` is `1` | `Agents Window`, `Cursor`, `Cursor Agent`, `Cursor CLI`, `Grok Build` | The code of the CLI 2026.12.15, which was not run |

Codex CLI and Grok Build ran `git commit` on Linux in their non-interactive mode, with a local server in place of the model.

These variables are not used:

- `CLAUDECODE`: the IDE extensions of Claude Code also set it in the integrated terminal, where people type.
- `GROK_SESSION_ID`: Grok Build documents it only for its own hooks, and 0.2.118 does not set it on shell commands.
- Any other value of `GROK_AGENT`: people set the variable to choose an agent definition.
- Installed programs, API keys and variables of an IDE: they do not show who runs Git.

## Several markers

An agent that is started by another agent inherits its markers. Codex CLI and Grok Build both pass on those of Claude Code. The rule cannot tell which of the two runs Git, so it accepts a disclosure of either one and names both in the error.

## Limits

- Everything started from an agent's shell inherits the marker, such as a terminal multiplexer or an editor. A commit that a person makes there is taken for the agent's. Unset the variable in that shell, or start it outside the agent.
- A command that a person types into the agent's own prompt, such as `!git commit` in Claude Code, may be taken for the agent's.
- Not checked: the desktop app of the Agents Window, cloud agents, the IDE extensions and desktop apps of Claude Code and Codex, Grok Build sessions that run on its background service, and systems other than Linux. If one of them does not set the marker, its commits pass without a disclosure.
- Older versions of an agent may not set the marker. The Cursor CLI 2025.08.27 [did not set `CURSOR_AGENT`](https://forum.cursor.com/t/cursor-cli-is-not-setting-cursor-agent-1-environment-variable-while-executing-bash-commands/132427).
- An agent can skip the hook with `git commit --no-verify` or unset the variable. The rule catches mistakes and is not a security control.
- commitlint ignores some messages, such as merges and `fixup!` commits, before any rule runs.

## License

[Apache License 2.0](https://github.com/publira/commitlint-config/blob/main/LICENSE)
