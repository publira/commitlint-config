# @publira/commitlint-plugin-assisted-by-format

The [commitlint](https://commitlint.js.org/) rule `publira/assisted-by-format`. It checks the `Assisted-by` trailers of a commit, if there are any:

```text
Assisted-by: Claude Code:claude-opus-5-6
Assisted-by: Codex CLI
```

- The value is `<agent>:<model-id>`, or the agent alone if the model is unknown.
- The agent and the model ID are not empty, the model ID has no spaces, and there are no angle brackets.
- Each agent has one trailer, whatever the model. Different agents have separate trailers.

The rule has no list of agents or models, and it does not require a disclosure. `always` and `never` have the same effect.

[`@publira/commitlint-config`](https://github.com/publira/commitlint-config/tree/main/packages/commitlint-config#readme) depends on this package and enables the rule, so repositories that extend the preset do not install it themselves.

## License

[Apache License 2.0](https://github.com/publira/commitlint-config/blob/main/LICENSE)
