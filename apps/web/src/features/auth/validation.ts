import { z } from "zod";

// Provisional, frontend-only rules (AF-DEC-002); server-side validation will own the real ones.
export const PASSWORD_MIN = 8;
const email = z.string().trim().min(1, "Enter your email.").pipe(z.email("Enter a valid email address."));

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});
export const signUpSchema = z.object({
  name: z.string().trim().min(1, "Enter your name."),
  email,
  password: z.string().min(1, "Create a password.").min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`),
});

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

/** First message per field, or null when valid. Values never leave this function. */
export function validate<K extends string>(schema: z.ZodType, values: Record<K, string>): FieldErrors<K> | null {
  const result = schema.safeParse(values);
  if (result.success) return null;
  const errors: FieldErrors<K> = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as K;
    if (key !== undefined && !errors[key]) errors[key] = issue.message;
  }
  return errors;
}
