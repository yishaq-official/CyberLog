import type { UserRole } from "../config/auth.js";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  image: string | null;
  role: UserRole;
  handle: string | null;
  bio: string;
  isBanned: boolean;
}

export interface AuthenticatedSession {
  id: string;
  userId: string;
  expiresAt: Date;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
      authSession?: AuthenticatedSession;
    }
  }
}

export {};
