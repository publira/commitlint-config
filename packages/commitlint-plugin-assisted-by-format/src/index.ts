import type { Plugin, SyncRule } from "@commitlint/types";
import { parseMessage } from "@publira/git-trailers";

const FORMAT =
  'write "Assisted-by: <agent>:<model-id>", or "Assisted-by: <agent>" if the model is unknown';

/** What is wrong with the value of one trailer, if anything. */
const findProblem = (value: string): string | undefined => {
  if (value === "") {
    return "Assisted-by must not be empty";
  }
  // A model ID may contain colons of its own, as in `llama3:8b`.
  const [agent = "", ...rest] = value.split(":");
  if (agent.trim() === "") {
    return "Assisted-by must name the agent before the colon";
  }
  if (/[<>]/u.test(value)) {
    return "Assisted-by must not contain an address or a placeholder in angle brackets";
  }
  if (rest.length === 0) {
    return;
  }
  const model = rest.join(":");
  if (model.trim() === "") {
    return "Assisted-by must have a model ID after the colon";
  }
  if (/\s/u.test(model) || agent !== agent.trim()) {
    return "Assisted-by must not have spaces around the colon or in the model ID";
  }
};

/** Agents that have more than one trailer, as first written. */
const findDuplicates = (values: string[]): string[] => {
  const agents = new Map<string, { count: number; name: string }>();
  for (const value of values) {
    const name = (value.split(":")[0] ?? "").trim();
    const id = name.replaceAll(/\s+/gu, " ").toLowerCase();
    const count = (agents.get(id)?.count ?? 0) + 1;
    agents.set(id, { count, name: agents.get(id)?.name ?? name });
  }
  return [...agents.values()]
    .filter(({ count, name }) => count > 1 && name !== "")
    .map(({ name }) => name);
};

/** The condition has no effect. Only the severity is configurable. */
const assistedByFormat: SyncRule = ({ raw }) => {
  const values = parseMessage(raw ?? "")
    .trailers.filter(({ key }) => key.toLowerCase() === "assisted-by")
    .map(({ value }) => value);
  const malformed = new Set(
    values.map(findProblem).filter((problem) => problem !== undefined)
  );
  const problems = [
    ...(malformed.size > 0 ? [`${[...malformed].join("; ")}; ${FORMAT}`] : []),
    ...findDuplicates(values).map(
      (agent) =>
        `Assisted-by must name each agent once, found "${agent}" more than once; keep one trailer for it`
    ),
  ];
  return [problems.length === 0, problems.join("; ")];
};

/** A commitlint plugin object, to be listed as is under `plugins`. */
const plugin: Plugin = {
  rules: { "publira/assisted-by-format": assistedByFormat },
};

export default plugin;
