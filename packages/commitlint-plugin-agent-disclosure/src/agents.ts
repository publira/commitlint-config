/** A coding agent that can be recognized while it runs `git commit`. */
export interface Agent {
  /** The name to suggest in a trailer. */
  name: string;
  /** Other names it is disclosed under, in lower case. */
  aliases: readonly string[];
  /** Whether the environment comes from a shell command the agent runs. */
  isRunning: (env: NodeJS.ProcessEnv) => boolean;
}

/**
 * Only variables that the agent sets on its own shell commands, so that Git
 * hands them to the hook. The README has the versions and the variables that
 * look suitable but are not, such as `CLAUDECODE`.
 */
const AGENTS: readonly Agent[] = [
  {
    aliases: [],
    isRunning: (env) => Boolean(env.CLAUDE_CODE_SESSION_ID),
    name: "Claude Code",
  },
  {
    aliases: ["codex"],
    isRunning: (env) => Boolean(env.CODEX_THREAD_ID),
    name: "Codex CLI",
  },
  {
    aliases: ["grok", "grok build cli"],
    // People set the same variable to the name of an agent definition.
    isRunning: (env) => env.GROK_AGENT === "1",
    name: "Grok Build",
  },
  {
    // Its own documentation calls it Grok Build since the rename from Cursor.
    aliases: ["cursor", "cursor agent", "cursor cli", "grok build"],
    isRunning: (env) => env.CURSOR_AGENT === "1",
    name: "Agents Window",
  },
];

/**
 * The agents whose markers are in the environment. An agent that another agent
 * starts inherits the markers of the first, so there can be several, and
 * nothing tells which of them runs Git.
 */
export const findRunningAgents = (env: NodeJS.ProcessEnv): Agent[] =>
  AGENTS.filter(({ isRunning }) => isRunning(env));

/** Whether the value of an `Assisted-by` trailer names the agent. */
export const isDisclosedBy = (
  { aliases, name }: Agent,
  value: string
): boolean => {
  const disclosed = (value.split(":")[0] ?? "")
    .trim()
    .replaceAll(/\s+/gu, " ")
    .toLowerCase();
  return disclosed === name.toLowerCase() || aliases.includes(disclosed);
};
