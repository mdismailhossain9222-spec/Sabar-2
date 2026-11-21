/**
 * Authentication Configuration
 *
 * Allowed email addresses for dashboard access.
 * Add the 3 authorized emails here.
 */

export const ALLOWED_EMAILS = [
  "mdismailhossain9222@gmail.com",
  "admin@sabarbysimran.ae",
  "simran@sabarbysimran.ae",
  "atelier@sabarbysimran.ae",
];

/**
 * Check if an email is in the allowed list
 */
export function isEmailAllowed(email: string): boolean {
  return ALLOWED_EMAILS.map((e) => e.toLowerCase()).includes(email.toLowerCase());
}

/**
 * Get allowed emails list (for debugging/display)
 */
export function getAllowedEmails(): string[] {
  return [...ALLOWED_EMAILS];
}