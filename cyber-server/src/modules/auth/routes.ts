import { Router } from "express";
import type { Auth } from "../../config/auth.js";
import { createAuthGuards, toSafeUserDto } from "../../middleware/auth.js";

export function createAuthRouter(auth: Auth): Router {
  const router = Router();
  const { requireAuth } = createAuthGuards(auth);

  router.get("/me", requireAuth, (req, res) => {
    const user = req.authUser!;
    const session = req.authSession!;

    res.status(200).json({
      user: toSafeUserDto(user),
      session: {
        id: session.id,
        expiresAt: session.expiresAt.toISOString(),
      },
    });
  });

  return router;
}
