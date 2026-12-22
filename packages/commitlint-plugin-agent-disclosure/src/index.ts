import type { Plugin, SyncRule } from "@commitlint/types";
import { parseMessage } from "@publira/git-trailers";

import { findRunningAgents, isDisclosedBy } from "./agents.ts";
import type { Agent } from "./agents.ts";

/**
 * Set to `1` by the `commit-msg` hook. A rule only sees the message, and the
 * agent that checks existing commits is not the author of them.
 */
const LOCAL_COMMIT = "PUBLIRA_LOCAL_COMMIT";

const RETRY =
  "with the exact model ID, or without the colon and the model ID if it is unknown";

const example = ({ name }: Agent) =>
  `--trailer "Assisted-by: ${name}:<model-id>"`;

const describeProblem = (agents: Agent[]): string => {
  const [agent] = agents;
  if (agent !== undefined && agents.length === 1) {
    return `message must disclose ${agent.name}, which runs this commit, in an Assisted-by trailer; nothing was committed, so run the same git commit command again and add ${example(agent)}, ${RETRY}`;
  }
  return `message must disclose the agent that runs this commit in an Assisted-by trailer; the environment has the markers of ${agents.map(({ name }) => name).join(" and ")}; nothing was committed, so run the same git commit command again and add the one that applies: ${agents.map(example).join(" or ")}, ${RETRY}`;
};

/** The condition has no effect. Only the severity is configurable. */
const agentDisclosure: SyncRule = ({ raw }) => {
  if (process.env[LOCAL_COMMIT] !== "1") {
    return [true];
  }
  const agents = findRunningAgents(process.env);
  if (agents.length === 0) {
    return [true];
  }
  const isDisclosed = parseMessage(raw ?? "").trailers.some(
    ({ key, value }) =>
      key.toLowerCase() === "assisted-by" &&
      agents.some((agent) => isDisclosedBy(agent, value))
  );
  return [isDisclosed, describeProblem(agents)];
};

/** A commitlint plugin object, to be listed as is under `plugins`. */
const plugin: Plugin = {
  rules: { "publira/agent-disclosure": agentDisclosure },
};

export default plugin;
