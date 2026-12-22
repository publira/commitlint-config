/**
 * A link to an agent's session, which only its owner can open. Without a
 * scheme, the host must not be a part of another host or URL.
 */
const SESSION_LINK =
  "(?:https?://|(?<![\\w./@=%-]))(?:www\\.)?(?:ampcode\\.com/threads/|app\\.devin\\.ai/sessions/|chatgpt\\.com/codex/(?:cloud/)?tasks/|claude\\.ai/(?:chat|code)/|cursor\\.com/agents[/?])[\\w./?=&%#~+-]+";

const REDACTED = "[session link removed]";

const ANY_LINK = new RegExp(SESSION_LINK, "iu");
const EVERY_LINK = new RegExp(SESSION_LINK, "giu");

/**
 * A line with nothing but a link and a label of a few words, as in
 * `Link to Devin run: https://…`.
 */
const LINK_LINE = new RegExp(
  `^(?:(?:[\\p{L}-]+ ){0,3}[\\p{L}-]+:[ \\t]*)?(?:\\[[^\\]]*\\]\\(${SESSION_LINK}\\)|<?${SESSION_LINK}>?)[ \\t]*$`,
  "iu"
);

// A trailer value continues on the indented lines below it.
const SPACE = "(?:[ \\t]|\\r?\\n[ \\t])+";
// Control characters are the colors in commitlint's output.
const WORD = "[^\\s\\p{Cc}]+";
const SESSION_TRAILER = new RegExp(
  `^(?<key>claude-session[ \\t]*:)(?:${SPACE})?${WORD}(?:${SPACE}${WORD})*`,
  "gimu"
);

/** Whether a line consists of a session link. */
export const isSessionLine = (line: string): boolean => LINK_LINE.test(line);

/** Whether a trailer is a session trailer or has a session link in it. */
export const isSessionTrailer = (key: string, value: string): boolean =>
  key.toLowerCase() === "claude-session" || ANY_LINK.test(value);

/** Replaces session links, so that a message can be shown in a log. */
export const redactSessionLinks = (text: string): string =>
  text
    .replaceAll(SESSION_TRAILER, `$<key> ${REDACTED}`)
    .replaceAll(EVERY_LINK, REDACTED);
