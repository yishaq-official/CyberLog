import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import type { Db, MongoClient } from "mongodb";
import type { Mailer } from "./mailer.js";

export type UserRole = "member" | "moderator" | "admin";

export interface AuthBaseConfig {
  secret: string;
  baseURL: string;
  clientOrigin: string;
  nodeEnv: "development" | "test" | "production";
  mailer: Mailer;
}

export interface AuthConfig extends AuthBaseConfig {
  db: Db;
  client?: MongoClient;
  /**
   * Enable MongoDB transactions for multi-document auth operations.
   * Keep false on standalone local MongoDB servers (no replica set);
   * enable true on MongoDB Atlas or replica set deployments.
   */
  useTransactions?: boolean;
}

export function buildAuthOptions(
  config: AuthBaseConfig,
  database: NonNullable<BetterAuthOptions["database"]>,
): BetterAuthOptions {
  return {
    secret: config.secret,
    baseURL: config.baseURL,
    trustedOrigins: [config.clientOrigin],
    database,

    emailAndPassword: {
      enabled: true,
      // Users can sign in & save drafts immediately after signup;
      // publishing is gated separately via requireVerifiedEmail ([OQ-03]).
      requireEmailVerification: false,
      autoSignIn: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 60 * 30,
      revokeSessionsOnPasswordReset: true,
      async sendResetPassword({ user, url }) {
        await config.mailer.sendPasswordResetEmail({
          to: user.email,
          url,
        });
      },
    },

    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      expiresIn: 60 * 60,
      async sendVerificationEmail({ user, url }) {
        // Better Auth defaults callbackURL to relative "/" (which resolves to
        // the backend API port instead of the frontend). Point relative paths
        // to the configured clientOrigin so clicking the link lands on the app.
        const parsedUrl = new URL(url);
        const callback = parsedUrl.searchParams.get("callbackURL");
        if (!callback || (callback.startsWith("/") && !callback.startsWith("//"))) {
          const targetPath = callback && callback !== "/" ? callback : "/dashboard";
          parsedUrl.searchParams.set(
            "callbackURL",
            `${config.clientOrigin}${targetPath}`,
          );
        }
        await config.mailer.sendVerificationEmail({
          to: user.email,
          url: parsedUrl.toString(),
        });
      },
    },

    user: {
      additionalFields: {
        role: {
          type: "string",
          required: false,
          defaultValue: "member",
          // Never allow clients to set or escalate their own role
          input: false,
        },
        handle: {
          type: "string",
          required: false,
          // Managed exclusively via validated /api/v1/me/profile endpoint (Module 2)
          input: false,
        },
        bio: {
          type: "string",
          required: false,
          defaultValue: "",
          input: false,
        },
        isBanned: {
          type: "boolean",
          required: false,
          defaultValue: false,
          input: false,
        },
      },
    },

    advanced: {
      useSecureCookies: config.nodeEnv === "production",
    },
  };
}

export function createAuth(config: AuthConfig) {
  const adapterConfig =
    config.client !== undefined
      ? { client: config.client, transaction: config.useTransactions ?? false }
      : { transaction: false };

  return betterAuth(
    buildAuthOptions(config, mongodbAdapter(config.db, adapterConfig)),
  );
}

export type Auth = ReturnType<typeof createAuth>;
