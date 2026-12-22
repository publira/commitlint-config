import { format } from "@commitlint/format";
import { redactSessionLinks } from "@publira/commitlint-plugin-agent-attribution";

/**
 * commitlint's own output, which repeats the whole message, without the
 * private session links that `publira/agent-attribution` rejects.
 */
const formatter: typeof format = (report, options) =>
  redactSessionLinks(format(report, options));

export default formatter;
