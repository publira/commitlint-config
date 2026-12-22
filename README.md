# Publira commitlint config

`@publira/commitlint-config` is a shareable [commitlint](https://commitlint.js.org/) configuration that gives Publira repositories one set of commit message rules. The [package README](packages/commitlint-config/README.md) covers how to use it and which messages it accepts.

## Packages

- `packages/commitlint-config` is the preset that repositories extend.
- Each custom rule gets its own package, `packages/commitlint-plugin-<rule>`, published as `@publira/commitlint-plugin-<rule>`. The preset lists it as a `workspace:` dependency and registers it, so consumers only install the preset. Rule names start with `publira/`:
  - [`publira/agent-attribution`](packages/commitlint-plugin-agent-attribution/README.md)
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

The tests also pack every package and install the preset from the tarballs in a temporary project with the lowest supported Node.js and commitlint versions. This needs access to the npm registry and nodejs.org unless pnpm has already cached the downloads.

The packages are written in TypeScript. Inside the workspace, commitlint loads `src/index.ts` directly, so a change takes effect without a build. `pnpm pack` builds `dist`, and the published manifest points to it.

## License

[Apache License 2.0](LICENSE)
