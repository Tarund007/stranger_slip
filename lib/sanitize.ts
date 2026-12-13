const URL_PATTERN =
  /(https?:\/\/|www\.|\.[a-z]{2,}\b|@[a-z0-9_]{2,})/i;
const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const PHONE_PATTERN = /(?:\+?\d[\d\s\-().]{7,}\d)/;

const BLOCKED_WORDS = [
  "nigger",
  "nigga",
  "faggot",
  "fag",
  "retard",
  "kike",
  "chink",
  "spic",
  "tranny",
  "kill yourself",
  "kys",
];

export function stripHtml(input: string): string {
  return input
    .replace(/<[^>]*>?/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function validateNoteText(rawText: string): {
  ok: boolean;
  cleaned: string;
  error?: string;
} {
  const cleaned = stripHtml(rawText);

  if (cleaned.length < 10) {
    return {
      ok: false,
      cleaned,
      error: "Note must be at least 10 characters.",
    };
  }
  if (cleaned.length > 140) {
    return {
      ok: false,
      cleaned,
      error: "Note must be 140 characters or fewer.",
    };
  }
  if (
    URL_PATTERN.test(cleaned) ||
    EMAIL_PATTERN.test(cleaned) ||
    PHONE_PATTERN.test(cleaned)
  ) {
    return {
      ok: false,
      cleaned,
      error:
        "Keep it anonymous — please remove links, @handles, emails, or phone numbers.",
    };
  }

  const lower = cleaned.toLowerCase();
  for (const word of BLOCKED_WORDS) {
    if (lower.includes(word)) {
      return {
        ok: false,
        cleaned,
        error: "Please keep notes respectful and free of slurs or harm.",
      };
    }
  }

  return { ok: true, cleaned };
}

export function sanitizeTag(rawTag?: string): string {
  if (!rawTag) return "Anonymous";
  const cleaned = stripHtml(rawTag).slice(0, 24);
  if (!cleaned || URL_PATTERN.test(cleaned)) return "Anonymous";
  return cleaned;
}
