/**
 * Field-level validation errors from the API, e.g.
 *
 *   { "status": 409, "error": "Validation errors.", "fields": { "email": "Email address already exists." } }
 *
 * lib/apiClient copies `fields` and `status` onto the Error it rejects with. Older
 * services re-threw the fields as JSON in the message, so that is read as well.
 */

export type FieldErrors = Record<string, string>;

function asFieldErrors(value: unknown): FieldErrors | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const out: FieldErrors = {};
  for (const [key, message] of Object.entries(value as Record<string, unknown>)) {
    if (typeof message === "string" && message) out[key] = message;
    else if (Array.isArray(message) && typeof message[0] === "string") out[key] = message[0];
  }
  return Object.keys(out).length ? out : null;
}

/** The API's per-field messages carried by a failed request, or null when there are none. */
export function fieldErrorsOf(error: unknown): FieldErrors | null {
  if (!error || typeof error !== "object") return null;
  const e = error as {
    fields?: unknown;
    message?: unknown;
    response?: { data?: { fields?: unknown } };
    originalError?: { response?: { data?: { fields?: unknown } } };
  };
  const direct = asFieldErrors(e.fields) || asFieldErrors(e.response?.data?.fields) || asFieldErrors(e.originalError?.response?.data?.fields);
  if (direct) return direct;
  if (typeof e.message === "string" && e.message.trimStart().startsWith("{")) {
    try {
      return asFieldErrors(JSON.parse(e.message).fields);
    } catch {
      return null;
    }
  }
  return null;
}

/** "Email address already exists." for one field; "Email: …  ·  Phone: …" for several. */
export function describeFieldErrors(fields: FieldErrors, labels: Record<string, string> = {}): string {
  const entries = Object.entries(fields);
  if (entries.length === 1) return entries[0][1];
  return entries.map(([key, message]) => `${labels[key] || humanize(key)}: ${message}`).join("  ·  ");
}

function humanize(key: string): string {
  const words = key.replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}
