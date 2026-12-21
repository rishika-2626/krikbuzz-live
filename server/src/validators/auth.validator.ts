import { z } from "zod";

export const signupSchema = z.strictObject({
  email: z.string().trim().email().toLowerCase(),

  name: z.string().trim().min(2).max(50),

  password: z.string().min(8).refine(
    (password) => Buffer.byteLength(password, "utf8") <= 72,
    {
      message: "Password must not exceed 72 bytes",
    }
  ),
});

export const loginSchema = z.strictObject({
  email: z.string().trim().email().toLowerCase(),

  password: z.string().min(1).refine(
    (password) => Buffer.byteLength(password, "utf8") <= 72,
    {
      message: "Invalid password length",
    }
  ),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;