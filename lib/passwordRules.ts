/** Mirrors the project's auth settings (supabase/config.toml):
 * at least 8 characters with a letter and a digit. */
export const PASSWORD_HINT = 'At least 8 characters, with a letter and a number';

export function passwordProblem(password: string): string | null {
  if (password.length < 8 || !/[a-z]/i.test(password) || !/\d/.test(password)) {
    return 'Use at least 8 characters, including a letter and a number.';
  }
  return null;
}
