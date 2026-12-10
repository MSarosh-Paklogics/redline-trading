const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
const utf8 = (s: string) => new TextEncoder().encode(s).length;

/** Reviewed policy for a NEW password: 15–128 code points, at most 512 UTF-8 bytes, well-formed. Never trims or normalizes. */
export function newPasswordProblem(value: string): string | null {
  if (LONE_SURROGATE.test(value)) return "The password contains an invalid character.";
  const length = Array.from(value).length;
  if (length < 15) return "Use at least 15 characters.";
  if (length > 128 || utf8(value) > 512) return "The password is too long (at most 128 characters and 512 bytes).";
  return null;
}

/** Existing password: only non-empty, well-formed and bounded; the new-password length rule does not apply. */
export function currentPasswordProblem(value: string): string | null {
  if (!value) return "Enter your current password.";
  if (LONE_SURROGATE.test(value) || utf8(value) > 512) return "That is not a valid password.";
  return null;
}
