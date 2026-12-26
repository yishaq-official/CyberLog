export interface EmailMessage {
  to: string;
  url: string;
}

export interface Mailer {
  sendVerificationEmail(message: EmailMessage): Promise<void>;
  sendPasswordResetEmail(message: EmailMessage): Promise<void>;
}

export function createConsoleMailer(nodeEnv: "development" | "test" | "production"): Mailer {
  return {
    async sendVerificationEmail({ to, url }) {
      if (nodeEnv === "production") {
        throw new Error(
          "SMTP/email provider is not configured for production verification emails",
        );
      }
      if (nodeEnv === "development") {
        console.log(`[mailer:dev] verification email -> to=${to} url=${url}`);
      }
    },

    async sendPasswordResetEmail({ to, url }) {
      if (nodeEnv === "production") {
        throw new Error(
          "SMTP/email provider is not configured for production password reset emails",
        );
      }
      if (nodeEnv === "development") {
        console.log(`[mailer:dev] password reset -> to=${to} url=${url}`);
      }
    },
  };
}
