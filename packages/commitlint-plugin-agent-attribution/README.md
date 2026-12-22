# @publira/commitlint-plugin-agent-attribution

The [commitlint](https://commitlint.js.org/) rule `publira/agent-attribution`. An `Assisted-by` trailer is the only place where a commit names an AI agent. The rule rejects the other ways:

- `Co-authored-by` and `Signed-off-by` trailers that name an AI agent
- `Claude-Session` trailers, and links to agent sessions in other trailers or in a footer
- Generated-by footers, such as `🤖 Generated with [Claude Code](…)` and `Made-with: Cursor`

People stay valid as co-authors, including people who are called Claude or Devin and people who work for an AI vendor. The rule therefore only recognizes full product names and the addresses that agents use, and it does not reject a name such as `Claude` with an unknown address.

A footer is a line of its own at the end of the message, next to or directly above the trailers. To quote one there, indent it or put it in a code block. Anywhere else in the body, the rule ignores it.

`always` and `never` have the same effect.

The package also exports `redactSessionLinks(text)`, which replaces session links in a text. The preset uses it to keep them out of commitlint's output.

[`@publira/commitlint-config`](https://github.com/publira/commitlint-config/tree/main/packages/commitlint-config#readme) depends on this package and enables the rule, so repositories that extend the preset do not install it themselves.

## License

[Apache License 2.0](https://github.com/publira/commitlint-config/blob/main/LICENSE)
