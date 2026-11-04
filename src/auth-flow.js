import { AuthInput, AuthResult } from "./auth-spec.js";
export class AuthFlow {
  constructor(client, origin) {
    this.client = client;
    this.origin = origin;
  }
  async execute(input) {
    const fail = (code, message) =>
      AuthResult.parse({ success: false, error: { code, message } });
    const parsed = AuthInput.safeParse(input);
    if (!parsed.success)
      return fail(
        "INVALID_INPUT",
        parsed.error.issues[0]?.message || "Check your details.",
      );
    if (!this.client)
      return fail("NOT_CONFIGURED", "Sign-in is temporarily unavailable.");
    try {
      const value = parsed.data;
      const callback = new URL("/auth/callback", this.origin).href;
      let response, notice;
      if (value.action === "update-password") {
        if (!value.recoveryVerified)
          return fail(
            "RECOVERY_REQUIRED",
            "Open a valid password reset link from your email first.",
          );
        const identity = await this.client.auth.getUser();
        if (identity.error || !identity.data?.user)
          return fail(
            "RECOVERY_REQUIRED",
            "Your reset link has expired. Request a new one.",
          );
        response = await this.client.auth.updateUser({
          password: value.password,
        });
        notice = "Password updated. Sign in with your new password.";
      }
      if (value.action === "signup") {
        response = await this.client.auth.signUp({
          email: value.email,
          password: value.password,
          options: { emailRedirectTo: callback },
        });
        notice =
          "If confirmation is needed, check your inbox and spam folder. Already registered? Sign in or continue with Google.";
      }
      if (value.action === "signin")
        response = await this.client.auth.signInWithPassword({
          email: value.email,
          password: value.password,
        });
      if (value.action === "forgot") {
        response = await this.client.auth.resetPasswordForEmail(value.email, {
          redirectTo: callback,
        });
        notice =
          "If an account exists for this email, a password reset link will arrive. Open it in this browser and check your spam folder.";
      }
      if (value.action === "resend") {
        response = await this.client.auth.resend({
          type: "signup",
          email: value.email,
          options: { emailRedirectTo: callback },
        });
        notice =
          "If your account needs confirmation, a new confirmation link will arrive. Already confirmed? Sign in instead.";
      }
      if (response.error) throw response.error;
      if (value.action === "signin" && !response.data?.session)
        return fail(
          "AUTH_FAILURE",
          "Sign-in could not be completed. Try again.",
        );
      return AuthResult.parse({
        success: true,
        data: { session: response.data?.session || null, notice },
      });
    } catch (error) {
      if (error.status === 429 || /rate.limit/.test(error.code || ""))
        return fail(
          "RATE_LIMITED",
          "Too many requests. Please wait before trying again.",
        );
      if (
        error.code === "email_not_confirmed" ||
        /^email not confirmed/i.test(error.message || "")
      )
        return fail(
          "AUTH_FAILURE",
          "Confirm your email before signing in. You can resend the confirmation below.",
        );
      if (
        error.code === "invalid_credentials" ||
        /^invalid login credentials/i.test(error.message || "")
      )
        return fail(
          "AUTH_FAILURE",
          "Email or password is incorrect. Try Google sign-in or reset your password.",
        );
      return fail(
        "AUTH_FAILURE",
        "The request could not be completed. Please try again shortly.",
      );
    }
  }
}
