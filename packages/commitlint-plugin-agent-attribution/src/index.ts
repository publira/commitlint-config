import type { Plugin, SyncRule } from "@commitlint/types";
import { parseMessage } from "@publira/git-trailers";
import type { ParsedMessage, Trailer } from "@publira/git-trailers";

import {
  isAgentIdentity,
  isGeneratedLine,
  isGeneratedTrailer,
} from "./agents.ts";
import { isSessionLine, isSessionTrailer } from "./sessions.ts";

export { redactSessionLinks } from "./sessions.ts";

const SESSION_PROBLEM = "must not link to an agent session";
const GENERATED_PROBLEM = "must not have a generated-by footer for an AI agent";

const AUTHORSHIP = new Map([
  ["co-authored-by", "Co-authored-by"],
  ["signed-off-by", "Signed-off-by"],
]);

const checkTrailer = ({ key, value }: Trailer): string | undefined => {
  if (isSessionTrailer(key, value)) {
    return SESSION_PROBLEM;
  }
  if (isGeneratedTrailer(key, value)) {
    return GENERATED_PROBLEM;
  }
  const authorship = AUTHORSHIP.get(key.toLowerCase());
  if (authorship !== undefined && isAgentIdentity(value)) {
    const name = value.replace(/\s*<.*$/u, "") || value;
    return `must not name an AI agent in ${authorship}, found "${name}"`;
  }
};

const checkLine = (line: string): string | undefined => {
  if (isSessionLine(line)) {
    return SESSION_PROBLEM;
  }
  if (isGeneratedLine(line)) {
    return GENERATED_PROBLEM;
  }
};

/**
 * Empty lines, trailers, and the rule that GitHub puts between a pull request
 * description and the co-authors. Footers can stand above them.
 */
const PASSED_OVER = /^(?:[a-z\d-]+[ \t]*:.*|-{3,})?[ \t]*$/iu;

/**
 * The lines that can be footers: the ones among the trailers, and the ones at
 * the end of the body. Further up, the same text is part of the description.
 */
const footerLines = ({ body, other }: ParsedMessage): string[] => {
  const end = body.findLastIndex(
    (line) => checkLine(line) === undefined && !PASSED_OVER.test(line)
  );
  return [...body.slice(end + 1), ...other];
};

/** The condition has no effect. Only the severity is configurable. */
const agentAttribution: SyncRule = ({ raw }) => {
  const message = parseMessage(raw ?? "");
  const problems = new Set(
    [
      ...message.trailers.map(checkTrailer),
      ...footerLines(message).map(checkLine),
    ].filter((problem) => problem !== undefined)
  );
  return [
    problems.size === 0,
    `message ${[...problems].join(", ")}; remove it and disclose the agent only with "Assisted-by: <agent>:<model-id>"`,
  ];
};

/** A commitlint plugin object, to be listed as is under `plugins`. */
const plugin: Plugin = {
  rules: { "publira/agent-attribution": agentAttribution },
};

export default plugin;
