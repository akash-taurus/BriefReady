/**
 * BriefReady — WhatsApp .txt export parser (S3c)
 * Owner: Sudhanshu Sharma (Backend & AI Pipeline)
 *
 * Strips timestamps and sender names, keeps message bodies, and windows
 * long exports to MAX_INPUT_CHARS. Pure function: no I/O.
 */

/** Mirrors lib/schema.ts MAX_INPUT_CHARS without pulling Zod into the browser. */
const DEFAULT_MAX_CHARS = 12_000;

export interface WhatsAppParseResult {
  text: string;
  truncated: boolean;
  messageCount: number;
  error: string | null;
}

const BRACKET_HEADER =
  /^\[([^\]]+)\]\s+([^:]{1,80}):\s?(.*)$/;
const DASH_HEADER =
  /^(\d{1,2}[/-]\d{1,2}[/-]\d{2,4},?\s+\d{1,2}:\d{2}(?:\s*[ap]m)?)\s+-\s+([^:]{1,80}):\s?(.*)$/i;

function stripHeader(line: string): string | null {
  const bracket = line.match(BRACKET_HEADER);
  if (bracket) return bracket[3] ?? "";
  const dashed = line.match(DASH_HEADER);
  if (dashed) return dashed[3] ?? "";
  return null;
}

/**
 * Parses a WhatsApp chat export into client message text.
 * Continuation lines stay attached to the previous message.
 */
export function parseWhatsAppExport(
  raw: string,
  maxChars: number = DEFAULT_MAX_CHARS,
): WhatsAppParseResult {
  const source = raw.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  if (source.trim().length === 0) {
    return {
      text: "",
      truncated: false,
      messageCount: 0,
      error: "That .txt file is empty. Paste the chat or choose another export.",
    };
  }

  const lines = source.split("\n");
  const messages: string[] = [];
  let sawHeader = false;

  for (const line of lines) {
    const body = stripHeader(line);
    if (body !== null) {
      sawHeader = true;
      messages.push(body);
      continue;
    }
    if (messages.length > 0) {
      messages[messages.length - 1] = `${messages[messages.length - 1]}\n${line}`;
    } else if (line.trim().length > 0) {
      messages.push(line);
    }
  }

  const joined = (sawHeader ? messages : [source])
    .map((message) => message.trim())
    .filter(Boolean)
    .join("\n");

  if (joined.trim().length === 0) {
    return {
      text: "",
      truncated: false,
      messageCount: 0,
      error: "No client messages were found in that .txt export.",
    };
  }

  if (joined.length <= maxChars) {
    return {
      text: joined,
      truncated: false,
      messageCount: messages.length,
      error: null,
    };
  }

  return {
    text: joined.slice(joined.length - maxChars),
    truncated: true,
    messageCount: messages.length,
    error: null,
  };
}
