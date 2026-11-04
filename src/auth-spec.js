import { z } from "zod";
const email = z.string().trim().email("Enter a valid email address.").max(254);
const password = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(128, "Use no more than 128 characters.");
export const AuthInput = z
  .discriminatedUnion("action", [
    z.object({ action: z.literal("signup"), email, password }),
    z.object({
      action: z.literal("signin"),
      email,
      password: z.string().min(1, "Enter your password.").max(128),
    }),
    z.object({ action: z.literal("forgot"), email }),
    z.object({ action: z.literal("resend"), email }),
    z.object({
      action: z.literal("update-password"),
      password,
      confirmPassword: z.string(),
      recoveryVerified: z.boolean(),
    }),
  ])
  .superRefine((value, ctx) => {
    if (
      value.action === "update-password" &&
      value.password !== value.confirmPassword
    )
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Passwords do not match.",
      });
  });
export const AuthResult = z.discriminatedUnion("success", [
  z.object({
    success: z.literal(true),
    data: z.object({
      session: z.unknown().optional(),
      notice: z.string().optional(),
    }),
  }),
  z.object({
    success: z.literal(false),
    error: z.object({
      code: z.enum([
        "INVALID_INPUT",
        "NOT_CONFIGURED",
        "AUTH_FAILURE",
        "RATE_LIMITED",
        "RECOVERY_REQUIRED",
      ]),
      message: z.string(),
    }),
  }),
]);
