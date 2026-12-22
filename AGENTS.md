# Commitlint Config Agent Guide

Repository-specific conventions for coding agents. [`README.md`](README.md) describes development, commits, pull requests and releases for everyone. Read it first. This guide does not repeat it.

## Package boundaries

- `packages/commitlint-config/` is the preset. It selects and configures rules, and contains no rule of its own.
- `packages/commitlint-plugin-<rule>/` holds one custom rule each, `publira/<rule>`. A new rule gets its own package, which the preset lists as a `workspace:*` dependency and registers as an object.
- `packages/git-trailers/` parses trailers for the rules. Do not parse them again in a rule.
- The names and markers of AI agents belong in the `agents.ts` files of the plugins that use them. Do not repeat them in `lefthook.yml`, `commitlint.config.mjs` or this guide.
- The root `commitlint.config.mjs` and `lefthook.yml` apply the preset to this repository. They follow the usage example in `packages/commitlint-config/README.md`. Change a rule in the preset, not here.

`packages/commitlint-config/README.md` is the reference for consumers, and its examples are test input: `test/package.test.ts` installs the packed preset with them. Update it together with the behavior.

## Verification

Run these commands from the repository root before every push. CI runs the same ones:

```sh
pnpm install --frozen-lockfile
pnpm check
pnpm typecheck
pnpm test
```

`pnpm test` needs access to the npm registry and nodejs.org. `pnpm fix` applies formatting and lint fixes.

## Commits and pull requests

- Use the `create-pr` skill to commit, push and open pull requests.
- The `commit-msg` hook checks your commits. When it rejects one, correct the message and run the command again. Do not use `--no-verify`.
- Apply the `ai-assisted` label yourself when you open a pull request whose commits carry an `Assisted-by` trailer, with `gh pr create --label ai-assisted`. When you push the first such commit to an existing pull request, use `gh pr edit --add-label ai-assisted`. Do not set the label on a pull request without the trailer.
- The commit type decides the release. Choose it as described under [Releases](README.md#releases), including for a change that rejects messages the preset accepted before.
- Do not change versions or `CHANGELOG.md` by hand. Release Please does.

## Language

Everything in the repository is in English, including code comments, commit messages, issues and pull requests. Answer the user in the language they write in.

## Skill packages

`npx skills` manages `.agents/skills/create-pr/`, the symlink in `.claude/skills/` and `skills-lock.json`. The maintenance bot in `publira/agents` updates them every week, so change the skill in `publira/.github`, not here. If this guide and the skill disagree, follow this guide.
