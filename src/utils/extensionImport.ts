export const MAX_IMPORT_CHARS = 8000;

export interface ImportedEmailPayload {
  v: 1;
  source: "gmail-extension";
  subject: string;
  sender: string;
  text: string;
  truncated: boolean;
}

function safeTruncate(str: string, maxChars: number): { value: string; truncated: boolean } {
  if (str.length <= maxChars) return { value: str, truncated: false };
  let end = maxChars;
  const code = str.charCodeAt(end - 1);
  if (code >= 0xd800 && code <= 0xdbff) end -= 1;
  return { value: str.slice(0, end).trimEnd(), truncated: true };
}

function decodeBase64UrlToUtf8(encoded: string): string {
  const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const padding = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + padding);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder("utf-8").decode(bytes);
}

/**
 * Reads and immediately strips a #brief=... payload passed by the
 * BriefReady Gmail extension. Never sends email text to a server.
 */
export function consumeBriefFromHash(): ImportedEmailPayload | null {
  if (typeof window === "undefined") return null;

  const hash = window.location.hash;
  if (!hash || !hash.startsWith("#brief=")) return null;

  const encoded = hash.slice("#brief=".length).trim();

  try {
    if (!encoded) return null;
    const raw = JSON.parse(decodeBase64UrlToUtf8(encoded));
    if (
      !raw ||
      typeof raw !== "object" ||
      raw.v !== 1 ||
      raw.source !== "gmail-extension" ||
      typeof raw.text !== "string"
    ) {
      return null;
    }

    const cleanedText = raw.text.trim();
    if (!cleanedText) return null;

    const { value: text, truncated } = safeTruncate(cleanedText, MAX_IMPORT_CHARS);

    return {
      v: 1,
      source: "gmail-extension",
      subject: typeof raw.subject === "string" ? raw.subject.trim() : "",
      sender: typeof raw.sender === "string" ? raw.sender.trim() : "",
      text,
      truncated: Boolean(raw.truncated) || truncated,
    };
  } catch {
    return null;
  } finally {
    window.history.replaceState(
      null,
      "",
      window.location.pathname + window.location.search
    );
  }
}