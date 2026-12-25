# @publira/commitlint-config

A shareable [commitlint](https://commitlint.js.org/) configuration that gives Publira repositories one set of commit message rules.

## Requirements

- Node.js 22.12.0 or later
- `@commitlint/cli` 21.3.0 or a later 21.x release

## Usage

These steps use [pnpm](https://pnpm.io/) and run commitlint from [Lefthook](https://lefthook.dev/) on every commit.

1. Allow Lefthook's install script in `pnpm-workspace.yaml`. The script activates the Git hooks. pnpm 12 fails the installation if the script is not listed.

   ```yaml
   allowBuilds:
     lefthook: true
   ```

2. Add the hook to `lefthook.yml`:

   ```yaml
   commit-msg:
     jobs:
       - name: commitlint
         run: pnpm exec commitlint --edit {1}
         env:
           PUBLIRA_LOCAL_COMMIT: "1"
   ```

   The variable makes the preset ask coding agents for [a disclosure](#checking-local-commits).

3. Extend the preset in `commitlint.config.mjs`:

   ```js
   export default { extends: ["@publira/commitlint-config"] };
   ```

4. Install the packages:

   ```sh
   pnpm add --save-dev @commitlint/cli @publira/commitlint-config lefthook
   ```

The preset brings `@commitlint/config-conventional` and the Publira rules with it. Do not install or register them separately.

Other contributors get the hook when they run `pnpm install`. If `git commit` prints nothing from Lefthook, run `pnpm exec lefthook install`. The install script does nothing when `CI` is set.

### Checking pull requests

People can skip a local hook, so check the commits again in CI. This is a GitHub Actions job for pull requests into `main`:

```yaml
steps:
  - uses: actions/checkout@v7
    with:
      fetch-depth: 0 # The check needs the history since main.
  - uses: pnpm/setup@v3
  - run: pnpm exec commitlint --from origin/main
```

Do not set `PUBLIRA_LOCAL_COMMIT` here. The check reads existing commits and cannot tell who made them, so it accepts a commit without a disclosure.

### Bundling the preset

An application can bundle the preset and use its `rules` and `plugins`, for example with `@commitlint/lint`. The `formatter` property is the path of a file in this package and is looked up when it is read. Reading it, which `@commitlint/load` and a copy such as `{ ...preset }` also do, throws an error if the bundle runs where no `node_modules` contains the preset.

## Accepted messages

The header is the first line of the message. It follows [Conventional Commits](https://www.conventionalcommits.org/) and takes one of these forms:

```text
docs: describe the release process
feat(viewer): add page spread toggle
feat(core)!: remove the core.css alias
```

- **Type**: required, in lower case, and one of `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style` and `test`.
- **Scope**: optional. It names the area of the repository that the change touches. The preset accepts any scope, because each repository has its own areas.
- **Breaking change**: marked with `!` before the colon, a `BREAKING CHANGE:` footer, or both.
- **Description**: required, starts in lower case and does not end with a period.
- **Length**: at most 100 characters for the whole header. GitHub adds the pull request number, such as ` (#123)`, to the subject of a squash merge, and commitlint counts it. Check commits and pull request titles before the merge, or raise `header-max-length` if you check merged commits.
- **Characters**: no Chinese, Japanese or Korean characters in the header. The body and footer may contain them.

The rules come from [`@commitlint/config-conventional`](https://github.com/conventional-changelog/commitlint/tree/master/%40commitlint/config-conventional), with these differences:

| Rule | Setting | Reason |
| --- | --- | --- |
| `body-max-line-length` | off | A squash merge uses the pull request description, which is not wrapped, as the message. |
| `footer-max-line-length` | off | Same as above. |
| `publira/agent-attribution` | error, `never` | `Assisted-by` is the only place where a commit names an AI agent. |
| `publira/agent-disclosure` | error, `always` | An agent that commits has to disclose itself. Only active in the [`commit-msg` hook](#checking-local-commits). |
| `publira/assisted-by-format` | error, `always` | A disclosure has to name the agent and, if known, the exact model. |
| `publira/header-cjk` | error, `never` | The header has to survive every terminal and log. |

## AI agents

A commit made with the help of an AI agent discloses it in an `Assisted-by` trailer. Let Git write the trailer:

```sh
git commit -m "feat(viewer): add page spread toggle" \
  --trailer "Assisted-by: Claude Code:claude-opus-5-6"
```

- The value is `<agent>:<model-id>`. Write the agent alone if the model is unknown. Each agent has one trailer.
- An AI agent must not appear in `Co-authored-by` or `Signed-off-by`. People can, including people who share a name with an agent or work for an AI vendor.
- `Claude-Session` trailers, links to agent sessions and footers such as `Generated with Claude Code` are rejected.

Outside the hook described below, a commit without a disclosure passes, because the message does not tell who made it.

The rules read trailers the way Git does, so only the last paragraph of a message counts. Text that the body quotes and text in a code block are not checked. The exact conditions are in the README files of [`publira/assisted-by-format`](https://github.com/publira/commitlint-config/tree/main/packages/commitlint-plugin-assisted-by-format#readme) and [`publira/agent-attribution`](https://github.com/publira/commitlint-config/tree/main/packages/commitlint-plugin-agent-attribution#readme).

### Checking local commits

The [`commit-msg` hook](#usage) can also catch a missing disclosure, because it sets `PUBLIRA_LOCAL_COMMIT` to `1` for the commitlint command.

When Claude Code, Codex CLI, Grok Build or the Agents Window (formerly Cursor) runs `git commit`, the message then needs an `Assisted-by` trailer for that agent. A trailer for another agent is not enough. The error shows the `--trailer` argument to add. Commits by people pass without a disclosure.

Set the variable only in this hook, not in a shell profile, in CI or for a command that checks a range such as `commitlint --from origin/main`. Those commands read existing commits, and whoever runs them is not the author.

The [README of `publira/agent-disclosure`](https://github.com/publira/commitlint-config/tree/main/packages/commitlint-plugin-agent-disclosure#readme) lists how each agent is recognized, the tested versions and the limits.

commitlint repeats the whole message when it reports a problem. The preset sets a `formatter` that removes session links from this output. A repository that sets its own `formatter`, or runs commitlint with `--format`, does not get this.

If a repository changes `core.commentChar`, the rules do not recognize the comments that Git adds to the message file. They can then miss trailers in the `commit-msg` hook, but still find them in the history.

## Overriding a rule

A rule in the repository's own configuration replaces the same rule in the preset. All other rules stay in effect. For example, a repository can limit its scopes and allow longer headers:

```js
export default {
  extends: ["@publira/commitlint-config"],
  rules: {
    "header-max-length": [2, "always", 120],
    "scope-enum": [2, "always", ["deps", "server", "viewer"]],
  },
};
```

These are the rules a repository is most likely to change:

- `scope-enum` to list the allowed scopes, and `scope-empty` to require one (`[2, "never"]`)
- `type-enum` to change the types; the new list replaces the whole default list
- `header-max-length` to change the length limit
- `subject-case` to allow descriptions that start with a capitalized name, such as `EPUB`
- `publira/header-cjk` to allow CJK characters (`[0]`)

The [commitlint rule reference](https://commitlint.js.org/reference/rules.html) describes the standard rules.

## Messages that are not checked

The preset keeps commitlint's default ignores. No rule, including the Publira rules, runs on a message whose first line looks like one of these:

- Merges, such as `Merge branch 'main' into feat/viewer` and `Merge pull request #1 from …`
- Reverts and reapplies that Git or GitHub writes, such as `Revert "feat(viewer): add page spread toggle"`. The match is on the leading word `Revert` or `Reapply`, in either case, followed by a space.
- `fixup!`, `squash!` and `amend!` commits
- A version alone, such as `v1.2.3` or `chore(release): v1.2.3`

The `revert:` type and Release Please's `chore(main): release 1.2.3` are ordinary headers and are checked. To check every message, set `defaultIgnores: false` in the repository's configuration.

## Upgrading

A release that can reject messages the preset accepted before is a breaking change, even if it fixes a bug. Below `1.0.0` it raises the minor version, such as `0.1.4` to `0.2.0`, and later the major version. A range such as `^0.1.0` does not include it, so the stricter rules only arrive when you change the range.

Before you do, read "BREAKING CHANGES" in the [release notes](https://github.com/publira/commitlint-config/releases). They describe what to change in your messages, or which rule to override to keep the old behavior.

## License

[Apache License 2.0](https://github.com/publira/commitlint-config/blob/main/LICENSE)
