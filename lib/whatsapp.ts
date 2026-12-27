/**
 * BriefReady — WhatsApp .txt export parser (S3c)
 * Owner: Sudhanshu Sharma (Backend & AI Pipeline)
 *
 * Strips timestamps and sender names, keeps message bodies, and windows
 * long exports to MAX_INPUT_CHARS. Pure function: no I/O.
 */

/** Mirrors lib/schema.ts MAX_INPUT_CHARS without pulling Zod into the browser. */
const DEFAULT_MAX_CHARS = 12_000;
export const MAX_UPLOAD_TAIL_BYTES = 250_000;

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
 * Detects binary file magic headers or NUL/control bytes from a sliced byte prefix.
 */
export function isLikelyBinaryBytes(bytes: Uint8Array): boolean {
  if (bytes.length === 0) return false;

  // Common binary signatures: PDF, PNG, JPEG, GIF, ZIP/DOCX/XLSX, PE/EXE
  if (
    (bytes.length >= 4 &&
      bytes[0] === 0x25 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x44 &&
      bytes[3] === 0x46) || // %PDF
    (bytes.length >= 4 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47) || // PNG
    (bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff) || // JPEG
    (bytes.length >= 4 &&
      bytes[0] === 0x47 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x38) || // GIF8
    (bytes.length >= 4 &&
      bytes[0] === 0x50 &&
      bytes[1] === 0x4b &&
      bytes[2] === 0x03 &&
      bytes[3] === 0x04) || // PK..
    (bytes.length >= 2 && bytes[0] === 0x4d && bytes[1] === 0x5a) // MZ
  ) {
    return true;
  }

  let controlCount = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i];
    if (b === 0x00) return true;
    if (b < 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0d) {
      controlCount += 1;
    }
  }
  return controlCount >= 3 || controlCount / bytes.length > 0.02;
}

function hasBinaryControlChars(text: string): boolean {
  if (text.length === 0) return false;
  const sample = text.slice(0, 8192);
  let badCount = 0;
  for (let i = 0; i < sample.length; i += 1) {
    const code = sample.charCodeAt(i);
    if (code === 0x0000) return true;
    if (
      code === 0xfffd ||
      (code < 0x0020 && code !== 0x0009 && code !== 0x000a && code !== 0x000d)
    ) {
      badCount += 1;
    }
  }
  return badCount >= 3 || badCount / sample.length > 0.02;
}

/**
 * Parses a WhatsApp chat export (or plain .txt request without timestamps)
 * into client message text. Continuation lines stay attached to the previous
 * message; overly long text windows cleanly to the latest `maxChars`.
 */
export function parseWhatsAppExport(
  raw: string,
  maxChars: number = DEFAULT_MAX_CHARS,
): WhatsAppParseResult {
  if (hasBinaryControlChars(raw)) {
    return {
      text: "",
      truncated: false,
      messageCount: 0,
      error:
        "That file appears to be binary or non-text. Please upload a plain .txt file or paste the text.",
    };
  }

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
      messageCount: sawHeader ? messages.length : 1,
      error: null,
    };
  }

  return {
    text: joined.slice(joined.length - maxChars),
    truncated: true,
    messageCount: sawHeader ? messages.length : 1,
    error: null,
  };
}
