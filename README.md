# Publira commitlint config

`@publira/commitlint-config` is a shareable [commitlint](https://commitlint.js.org/) configuration that gives Publira repositories one set of commit message rules. The [package README](packages/commitlint-config/README.md) covers its status and requirements.

## Packages

- `packages/commitlint-config` is the preset that repositories extend.
- Each custom rule gets its own package, `packages/commitlint-plugin-<rule>`, published as `@publira/commitlint-plugin-<rule>`. The preset lists it as a `workspace:` dependency and registers it, so consumers only install the preset. There are no custom rules yet.

## Development

The repository is a pnpm workspace. Install [pnpm](https://pnpm.io/), then run these commands from the repository root. pnpm downloads the Node.js version the repository uses.

```sh
pnpm install --frozen-lockfile
pnpm check # lint and check formatting
pnpm test  # run the tests
pnpm --dir packages/commitlint-config pack # create the npm tarball
```

`pnpm fix` formats files and applies the available lint fixes. Pull request CI runs the same install, `pnpm check` and `pnpm test`.

The tests also pack every package and install the preset from the tarballs in a temporary project with the lowest supported Node.js and commitlint versions. This needs access to the npm registry and nodejs.org unless pnpm has already cached the downloads.

The packages are plain JavaScript, so there is no build step.

## License

[Apache License 2.0](LICENSE)
