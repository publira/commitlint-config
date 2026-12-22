# Publira commitlint config

`@publira/commitlint-config` is a shareable [commitlint](https://commitlint.js.org/) configuration that gives Publira repositories one set of commit message rules. The [package README](packages/commitlint-config/README.md) covers how to use it and which messages it accepts.

## Packages

- `packages/commitlint-config` is the preset that repositories extend.
- Each custom rule gets its own package, `packages/commitlint-plugin-<rule>`, published as `@publira/commitlint-plugin-<rule>`. The preset lists it as a `workspace:` dependency and registers it, so consumers only install the preset. Rule names start with `publira/`:
  - [`publira/agent-attribution`](packages/commitlint-plugin-agent-attribution/README.md)
  - [`publira/agent-disclosure`](packages/commitlint-plugin-agent-disclosure/README.md)
  - [`publira/assisted-by-format`](packages/commitlint-plugin-assisted-by-format/README.md)
  - [`publira/header-cjk`](packages/commitlint-plugin-header-cjk/README.md)
- `packages/git-trailers` is the [trailer parser](packages/git-trailers/README.md) that the rules share.

## Development

The repository is a pnpm workspace. Open it in the Dev Container, which provides pnpm and installs the dependencies when it is created, or install [pnpm](https://pnpm.io/) 11 or later yourself. Then run these commands from the repository root. pnpm downloads the pnpm and Node.js versions pinned under `devEngines` in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm check     # lint and check formatting
pnpm typecheck # check types
pnpm test      # run the tests
pnpm build     # build every package into its dist directory
pnpm --dir packages/commitlint-config pack # create the npm tarball
```

`pnpm fix` formats files and applies the available lint fixes. Pull request CI runs the same install, `pnpm check`, `pnpm typecheck` and `pnpm test`.

The tests also pack every package, install the preset from the tarballs in a temporary Git repository and commit through a Lefthook hook. They do this with the lowest supported and with the latest Node.js and commitlint versions, and take the configuration from the [package README](packages/commitlint-config/README.md#usage). This needs access to the npm registry and nodejs.org unless pnpm has already cached the downloads.

### Commits

This repository checks its own commits with the preset in `packages/commitlint-config`. `pnpm install` activates a Lefthook `commit-msg` hook, except when `CI` is set. The hook uses the source in your checkout, not a published version, so a change to a rule applies to your next commit. If `git commit` prints nothing from Lefthook, run `pnpm exec lefthook install`.

The [package README](packages/commitlint-config/README.md#accepted-messages) describes the accepted messages. You can also run the check yourself:

```sh
echo "feat: add a rule" | pnpm exec commitlint # check a message
pnpm exec commitlint --from origin/main        # check the commits of your branch
```

If the hook rejects a commit, nothing is committed and your changes stay staged. The output names each rule that failed. Run `git commit` again with a corrected message, or open the rejected one in your editor:

```sh
git commit --edit --file="$(git rev-parse --git-path COMMIT_EDITMSG)"
```

A commit that you make yourself needs no AI disclosure. A coding agent has to add an [`Assisted-by` trailer](packages/commitlint-config/README.md#ai-agents) to its commits, and the hook shows the argument to add if it is missing.

### Pull requests

A squash merge turns the title and the description of the pull request into the commit message on `main`, so the title follows the same rules as a commit header. CI does not check commit messages or titles. Check your pull request with the [GitHub CLI](https://cli.github.com/):

```sh
gh pr view --json title,body --jq '.title + "\n\n" + .body' | pnpm exec commitlint
```

If a commit in the pull request has an `Assisted-by` trailer, add the `ai-assisted` label when you open it, for example with `gh pr create --label ai-assisted`. This is the author's responsibility, and neither the hook nor CI does it for you.

Coding agents follow [`AGENTS.md`](AGENTS.md) and the shared [`create-pr` skill](.agents/skills/create-pr/SKILL.md).

### Source and builds

The packages are written in TypeScript. Inside the workspace, commitlint loads `src/index.ts` directly, so a change takes effect without a build. `pnpm pack` builds `dist`, and the published manifest points to it.

## Releases

[Release Please](https://github.com/googleapis/release-please) manages the versions, the changelog, the Git tags and the GitHub releases. All public packages share one version, because a fix in a plugin only reaches consumers when the preset is released too.

1. Merge pull requests into `main` with a [Conventional Commits](https://www.conventionalcommits.org/) title. The [release workflow](.github/workflows/release.yml) then opens or updates one release pull request, which sets the next version in every package and updates `CHANGELOG.md`.
2. Approve the workflow runs in the merge box of the release pull request. GitHub holds them because the pull request comes from `GITHUB_TOKEN`, so CI does not start by itself. Each update of the pull request needs a new approval.
3. Merge the release pull request once CI passes. The workflow then creates the `v<version>` tag and the GitHub release, packs every package, runs the consumer test on these tarballs and publishes the same files to npm. Finally, it adds the supported Node.js and commitlint versions to the release notes.

The commit type decides the version. Below `1.0.0`, a breaking change raises the minor version, and `feat` and `fix` raise the patch version.

Use `test`, `ci` or `chore` for a change that only affects tests, CI or development dependencies. These types do not open a release pull request by themselves and are left out of the changelog.

If a job fails after the release was created, use **Re-run failed jobs**. It publishes the tarballs that were already tested and skips the versions that are on npm. **Re-run all jobs** publishes nothing, because Release Please does not create the release again.

### Changes that reject accepted messages

A change is breaking if the preset can reject a message that it accepted before, even if the change fixes a bug. Mark it with `!` and describe in a `BREAKING CHANGE:` footer what consumers have to do. Release Please copies the footer into the release notes, and the [package README](packages/commitlint-config/README.md#upgrading) tells consumers to look for it there.

### npm permissions

The workflow publishes through [trusted publishing](https://docs.npmjs.com/trusted-publishers), so the repository has no npm token. Each package trusts only `release.yml` in this repository.

npm can only set this up for a package that exists. For a new package, a maintainer with write access to the `@publira` scope therefore creates a placeholder first. [Staging](https://docs.npmjs.com/staged-publishing) the package does this, and publishes only an empty version `0.0.0-stage`:

```sh
pnpm --dir packages/<package> stage publish --access public --no-git-checks
```

Reject the staged version with `pnpm stage reject <stage-id>`, because the workflow publishes the real one. Then allow the workflow to publish the package. This needs npm 11.15 or later. Run it outside this repository, where `devEngines` rejects npm:

```sh
npm trust github @publira/<package> --repo publira/commitlint-config --file release.yml --allow-publish
```

The permission expires unless the workflow publishes the package within two days, so add it shortly before merging a release pull request. After that release, select "Require two-factor authentication and disallow tokens" in the package settings on npm.

## License

[Apache License 2.0](LICENSE)
