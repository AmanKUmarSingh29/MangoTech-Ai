/**
 * Shared input validation for auth + profile forms.
 * Kept server-side authoritative; the client mirrors these rules for UX.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface PasswordCheck {
  valid: boolean;
  score: number; // 0..5
  errors: string[];
}

export function validateEmail(email: unknown): string | null {
  if (typeof email !== "string" || email.trim().length === 0) {
    return "Email is required";
  }
  if (email.length > 254 || !EMAIL_RE.test(email.trim())) {
    return "Please enter a valid email address";
  }
  return null;
}

export function validateName(name: unknown): string | null {
  if (typeof name !== "string" || name.trim().length === 0) {
    return "Full name is required";
  }
  if (name.trim().length < 2) return "Name must be at least 2 characters";
  if (name.trim().length > 80) return "Name must be under 80 characters";
  return null;
}

/**
 * Password policy: min 8 chars, at least one letter and one number.
 * Score rewards length, mixed case, digits and symbols.
 */
export function validatePassword(password: unknown): PasswordCheck {
  const errors: string[] = [];
  if (typeof password !== "string" || password.length === 0) {
    return { valid: false, score: 0, errors: ["Password is required"] };
  }
  if (password.length < 8) errors.push("At least 8 characters");
  if (password.length > 128) errors.push("At most 128 characters");
  if (!/[A-Za-z]/.test(password)) errors.push("At least one letter");
  if (!/\d/.test(password)) errors.push("At least one number");
  if (/\s/.test(password)) errors.push("No spaces allowed");

  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  return { valid: errors.length === 0, score, errors };
}

export function validateBio(bio: unknown): string | null {
  if (bio === undefined || bio === null || bio === "") return null;
  if (typeof bio !== "string") return "Invalid bio";
  if (bio.length > 280) return "Bio must be under 280 characters";
  return null;
}

/** Rejects control characters / oversized payloads in free-text fields. */
export function validateTitle(title: unknown): string | null {
  if (typeof title !== "string" || title.trim().length === 0) {
    return "Title is required";
  }
  const trimmed = title.trim();
  if (trimmed.length > 120) return "Title must be under 120 characters";
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001F]/.test(trimmed)) return "Title contains invalid characters";
  return null;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
