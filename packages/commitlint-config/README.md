# @publira/commitlint-config

A shareable [commitlint](https://commitlint.js.org/) configuration that gives Publira repositories one set of commit message rules.

The package is not on npm yet. [Issue #1](https://github.com/publira/commitlint-config/issues/1) tracks the work toward the first release.

## Requirements

- Node.js 22.12.0 or later
- `@commitlint/cli` 21.3.0 or a later 21.x release

## Usage

Install `@commitlint/cli` and this package as development dependencies, then extend the preset in `commitlint.config.mjs`:

```js
export default { extends: ["@publira/commitlint-config"] };
```

The preset brings `@commitlint/config-conventional` and the Publira rules with it. Do not install or register them separately.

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
| `publira/header-cjk` | error, `never` | The header has to survive every terminal and log. |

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

## License

[Apache License 2.0](https://github.com/publira/commitlint-config/blob/main/LICENSE)
