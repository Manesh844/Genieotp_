/**
 * Utility functions for referral code generation and validation
 */

/**
 * Generates a unique referral code as firstName + 3 random digits.
 * @param firstName The user's first name.
 * @param existingCodes Set of existing referral codes to ensure uniqueness.
 * @returns A unique referral code string.
 */
export function generateUniqueReferralCode(firstName: string, existingCodes: Set<string>): string {
  // Sanitize firstName: take first word, remove non-letters, capitalize
  const sanitized = firstName.split(' ')[0].replace(/[^A-Za-z]/g, '').toUpperCase() || 'USER';
  let code: string;
  do {
    const randomDigits = Math.floor(100 + Math.random() * 900).toString(); // 3 digits
    code = sanitized + randomDigits;
  } while (existingCodes.has(code));
  return code;
}

/**
 * Validates if a referral code matches the format: letters followed by 3 digits.
 * @param code The referral code to validate.
 * @returns True if valid, false otherwise.
 */
export function isValidReferralCode(code: string): boolean {
  return /^[A-Z]+\d{3}$/.test(code);
}
