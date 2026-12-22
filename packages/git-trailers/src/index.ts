/** A trailer with its key as written and its value unfolded to one line. */
export interface Trailer {
  key: string;
  value: string;
}

export interface ParsedMessage {
  /** The lines between the title and the trailer block, without comments. */
  body: string[];
  /** The lines of the trailer block that are neither trailers nor code. */
  other: string[];
  trailers: Trailer[];
}

/**
 * Git's default comment prefix. A rule cannot see `core.commentChar`, and the
 * result must not depend on the machine.
 */
const COMMENT = "#";

/** `git commit --verbose` appends the diff below this line. */
const SCISSORS = `${COMMENT} ------------------------ >8 ------------------------\n`;

/** One of these lets a block with other lines in it count as trailers. */
const GIT_GENERATED = ["Signed-off-by: ", "(cherry picked from commit "];

/**
 * A key, optional spaces and the separator. As in Git, only ASCII letters,
 * digits and hyphens form a key. A URL such as `https://example.com` is not a
 * trailer.
 */
const TRAILER = /^(?<key>[a-z\d-]+)(?::(?!\/\/)|[ \t]+:)(?<value>[^]*)$/iu;

// Git's `isspace`. `\s` and `trim()` also match characters such as U+00A0.
const trim = (text: string) => text.replaceAll(/^[ \t\r\n]+|[ \t\r\n]+$/gu, "");
const startsWithSpace = (line: string) => /^[ \t\r\n]/u.test(line);
const isBlank = (line: string) => trim(line) === "";
const isComment = (line: string) => line.startsWith(COMMENT);

const removeLineEnd = (line: string) => line.replace(/\r?\n$/u, "");

/** Splits text into lines that end with a line feed, even the last one. */
const splitLines = (text: string): string[] =>
  text
    .replace(/\n$/u, "")
    .split("\n")
    .map((line) => `${line}\n`);

/** Drops the scissors line and all below it. */
const cutAtScissors = (message: string): string => {
  if (message.startsWith(SCISSORS)) {
    return "";
  }
  const index = message.indexOf(`\n${SCISSORS}`);
  return index === -1 ? message : message.slice(0, index + 1);
};

/**
 * The number of lines before the comments, empty lines and old-style
 * `Conflicts:` list that end the message. Git's `ignored_log_message_bytes`.
 */
const countMessageLines = (lines: string[]): number => {
  let end: number | undefined;
  let inConflicts = false;
  for (const [index, line] of lines.entries()) {
    if (isComment(line) || line === "\n") {
      end ??= index;
    } else if (line === "Conflicts:\n") {
      inConflicts = true;
      end ??= index;
    } else if (!(inConflicts && line.startsWith("\t"))) {
      end = undefined;
      inConflicts = false;
    }
  }
  return end ?? lines.length;
};

/**
 * The index of the first line of the trailer block, or the number of lines
 * without one. The block is the last paragraph, but never the title. It holds
 * only trailers, or a trailer that Git generated and at least 25% trailers.
 * Git's `find_trailer_block_start`.
 */
const findBlockStart = (lines: string[], titleEnd: number): number => {
  let isGenerated = false;
  let trailers = 0;
  let others = 0;
  // Indented lines belong to the line above them, which comes later here.
  let continuations = 0;
  let hasContent = false;

  for (let index = lines.length - 1; index >= titleEnd; index -= 1) {
    const line = lines[index] ?? "";
    if (isComment(line)) {
      others += continuations;
      continuations = 0;
    } else if (isBlank(line)) {
      if (hasContent) {
        others += continuations;
        const isBlock = isGenerated
          ? trailers * 3 >= others
          : trailers > 0 && others === 0;
        return isBlock ? index + 1 : lines.length;
      }
    } else {
      hasContent = true;
      if (GIT_GENERATED.some((prefix) => line.startsWith(prefix))) {
        isGenerated = true;
        trailers += 1;
        continuations = 0;
      } else if (TRAILER.test(line)) {
        trailers += 1;
        continuations = 0;
      } else if (startsWithSpace(line)) {
        continuations += 1;
      } else {
        others += continuations + 1;
        continuations = 0;
      }
    }
  }
  return lines.length;
};

const FENCE = /^ {0,3}(?<marks>`{3,}|~{3,})(?<info>.*)/u;

/**
 * The indexes of the lines in fenced code blocks, with the fences. A fence
 * that is never closed does not count, so that it cannot hide the trailers.
 */
const findFencedLines = (lines: string[]): Set<number> => {
  const fenced = new Set<number>();
  let open: { index: number; marks: string } | undefined;
  for (const [index, line] of lines.entries()) {
    const { marks = "", info = "" } = FENCE.exec(line)?.groups ?? {};
    if (open === undefined) {
      // Backticks in the rest of the line make it inline code.
      if (marks !== "" && !(marks.startsWith("`") && info.includes("`"))) {
        open = { index, marks };
      }
    } else if (marks.startsWith(open.marks) && isBlank(info)) {
      for (let inside = open.index; inside <= index; inside += 1) {
        fenced.add(inside);
      }
      open = undefined;
    }
  }
  return fenced;
};

/** Joins indented lines to the trailer above them. */
const joinContinuations = (lines: string[]): string[] => {
  const joined: string[] = [];
  let isInTrailer = false;
  for (const line of lines) {
    if (isInTrailer && startsWithSpace(line)) {
      joined.push(`${joined.pop()}${line}`);
    } else {
      joined.push(line);
      isInTrailer = TRAILER.test(line);
    }
  }
  return joined;
};

/**
 * Splits an unprocessed commit message, such as the file a `commit-msg` hook
 * receives or a message from the history. The trailers are the ones that
 * `git interpret-trailers --parse --no-divider` prints in a repository without
 * trailer configuration. `--no-divider` fits because a `---` line in a commit
 * message does not start a patch.
 *
 * Unlike Git, it leaves out lines in a fenced code block. Git takes them for
 * trailers if the block is in the last paragraph and has a sign-off in it.
 */
export const parseMessage = (message: string): ParsedMessage => {
  const allLines = splitLines(cutAtScissors(message));
  const lines = allLines.slice(0, countMessageLines(allLines));
  const titleEnd = lines.findIndex((line) => !isComment(line) && isBlank(line));
  if (titleEnd === -1) {
    return { body: [], other: [], trailers: [] };
  }

  const blockStart = findBlockStart(lines, titleEnd);
  const parsed: ParsedMessage = {
    body: lines
      .slice(titleEnd, blockStart)
      .filter((line) => !isComment(line))
      .map(removeLineEnd),
    other: [],
    trailers: [],
  };
  const fenced = findFencedLines(lines);
  const block = lines
    .map((line, index) => (fenced.has(index) ? COMMENT : line))
    .slice(blockStart);
  for (const line of joinContinuations(block)) {
    const { key, value } = TRAILER.exec(line)?.groups ?? {};
    if (key !== undefined && value !== undefined) {
      parsed.trailers.push({
        key,
        value: trim(trim(value).replaceAll(/\n[ \t\r\n]*/gu, " ")),
      });
    } else if (!isComment(line)) {
      parsed.other.push(removeLineEnd(line));
    }
  }
  return parsed;
};
