# @publira/git-trailers

A parser that reads [trailers](https://git-scm.com/docs/git-interpret-trailers) from a commit message the way Git does. The commitlint rules in this repository share it.

```js
import { parseMessage } from "@publira/git-trailers";

const { trailers } = parseMessage(message);
// [{ key: "Assisted-by", value: "Codex CLI:gpt-6" }]
```

Pass the original message, such as the file a `commit-msg` hook receives or the output of `git log --format=%B`. The trailers are the ones that `git interpret-trailers --parse --no-divider` prints in a repository without trailer configuration, and the tests compare the two. Keys stay as written, so compare them without regard to case.

Lines in a fenced code block are an exception. Git takes them for trailers if the code block is in the last paragraph and has a `Signed-off-by` line in it. The parser leaves them out, because they are quoted.

Two settings are fixed, so that a message gives the same result on every machine:

- Comment lines start with `#`. `core.commentChar` and `core.commentString` are not read.
- A line such as `https://example.com` is not a trailer. Older versions of Git take `https` for a key.

`body` contains the lines between the title and the trailers, and `other` the lines among the trailers that are neither trailers nor code. Neither contains comments.

## License

[Apache License 2.0](https://github.com/publira/commitlint-config/blob/main/LICENSE)
