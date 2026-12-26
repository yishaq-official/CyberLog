import { fromNodeHeaders } from "better-auth/node";
import type { NextFunction, Request, Response } from "express";
import type { Auth, UserRole } from "../config/auth.js";
import { AppError } from "../shared/errors.js";
import type {
  AuthenticatedSession,
  AuthenticatedUser,
} from "../types/express.js";

const VALID_ROLES = new Set<UserRole>(["member", "moderator", "admin"]);

function normalizeRole(value: unknown): UserRole {
  if (typeof value === "string" && VALID_ROLES.has(value as UserRole)) {
    return value as UserRole;
  }
  return "member";
}

function mapSessionUser(rawUser: Record<string, unknown>): AuthenticatedUser {
  return {
    id: String(rawUser["id"] ?? ""),
    email: typeof rawUser["email"] === "string" ? rawUser["email"] : "",
    name: typeof rawUser["name"] === "string" ? rawUser["name"] : "",
    emailVerified: rawUser["emailVerified"] === true,
    image: typeof rawUser["image"] === "string" ? rawUser["image"] : null,
    role: normalizeRole(rawUser["role"]),
    handle: typeof rawUser["handle"] === "string" ? rawUser["handle"] : null,
    bio: typeof rawUser["bio"] === "string" ? rawUser["bio"] : "",
    isBanned: rawUser["isBanned"] === true,
  };
}

function mapSession(rawSession: Record<string, unknown>): AuthenticatedSession {
  const expiresRaw = rawSession["expiresAt"];
  const expiresAt =
    expiresRaw instanceof Date
      ? expiresRaw
      : new Date(typeof expiresRaw === "string" ? expiresRaw : 0);

  return {
    id: String(rawSession["id"] ?? ""),
    userId: String(rawSession["userId"] ?? ""),
    expiresAt,
  };
}

export function toSafeUserDto(user: AuthenticatedUser) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    emailVerified: user.emailVerified,
    image: user.image,
    role: user.role,
    handle: user.handle,
    bio: user.bio,
  };
}

export function createAuthGuards(auth: Auth) {
  async function loadSession(req: Request): Promise<{
    user: AuthenticatedUser;
    session: AuthenticatedSession;
  } | null> {
    const result = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!result) return null;

    return {
      user: mapSessionUser(result.user as unknown as Record<string, unknown>),
      session: mapSession(
        result.session as unknown as Record<string, unknown>,
      ),
    };
  }

  async function optionalAuth(
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const loaded = await loadSession(req);
      if (loaded && !loaded.user.isBanned) {
        req.authUser = loaded.user;
        req.authSession = loaded.session;
      }
      next();
    } catch (err) {
      next(err);
    }
  }

  async function requireAuth(
    req: Request,
    _res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const loaded = await loadSession(req);
      if (!loaded) {
        next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
        return;
      }

      if (loaded.user.isBanned) {
        next(
          new AppError(
            403,
            "ACCOUNT_SUSPENDED",
            "This account has been suspended",
          ),
        );
        return;
      }

      req.authUser = loaded.user;
      req.authSession = loaded.session;
      next();
    } catch (err) {
      next(err);
    }
  }

  return { optionalAuth, requireAuth };
}

export function requireVerifiedEmail(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.authUser) {
    next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
    return;
  }

  if (!req.authUser.emailVerified) {
    next(
      new AppError(
        403,
        "EMAIL_NOT_VERIFIED",
        "Verify your email address before performing this action",
      ),
    );
    return;
  }

  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  const allowed = new Set<UserRole>(allowedRoles);

  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      next(new AppError(401, "UNAUTHORIZED", "Authentication required"));
      return;
    }

    if (!allowed.has(req.authUser.role)) {
      next(
        new AppError(
          403,
          "FORBIDDEN",
          "You do not have permission to perform this action",
        ),
      );
      return;
    }

    next();
  };
}
