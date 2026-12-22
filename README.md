# @publira/commitlint-config

A shareable [commitlint](https://commitlint.js.org/) configuration that gives Publira repositories one set of commit message rules.

The package is not on npm yet, and the preset does not define any rules yet. [Issue #1](https://github.com/publira/commitlint-config/issues/1) tracks the work toward the first release.

## Requirements

- Node.js 22.12.0 or later
- `@commitlint/cli` 21

## Development

Install [pnpm](https://pnpm.io/), then run these commands from the repository root. pnpm downloads the Node.js version the repository uses.

```sh
pnpm install --frozen-lockfile
pnpm check # lint and check formatting
pnpm test  # run the tests
pnpm pack  # create the npm tarball
```

`pnpm fix` formats files and applies the available lint fixes. Pull request CI runs the same install, `pnpm check` and `pnpm test`.

The tests also pack the preset and install the tarball in a temporary project with the lowest supported Node.js and commitlint versions. This needs access to the npm registry and nodejs.org unless pnpm has already cached the downloads.

The preset is plain JavaScript in `src/`, so there is no build step.

## License

[Apache License 2.0](LICENSE)
