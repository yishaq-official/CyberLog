import { Router } from "express";
import type { Auth } from "../../config/auth.js";
import { createAuthGuards } from "../../middleware/auth.js";
import { parseOrThrow } from "../../middleware/validate.js";
import { AppError } from "../../shared/errors.js";
import type { ProfileStore } from "./repository.js";
import { handleParamSchema, updateProfileSchema } from "./schema.js";

export function createUsersRouter(
  profileStore: ProfileStore,
  auth?: Auth,
): Router {
  const router = Router();

  router.get("/authors/:handle", async (req, res, next) => {
    try {
      const { handle } = parseOrThrow(
        handleParamSchema,
        req.params,
        "Invalid author handle",
      );

      const author = await profileStore.findPublicByHandle(handle);
      if (!author) {
        next(new AppError(404, "AUTHOR_NOT_FOUND", "Author not found"));
        return;
      }

      res.status(200).json({ author });
    } catch (err) {
      next(err);
    }
  });

  if (auth) {
    const { requireAuth } = createAuthGuards(auth);

    router.patch("/me/profile", requireAuth, async (req, res, next) => {
      try {
        const patch = parseOrThrow(
          updateProfileSchema,
          req.body,
          "Invalid profile update payload",
        );

        const updated = await profileStore.updateById(req.authUser!.id, patch);
        if (!updated) {
          next(new AppError(404, "USER_NOT_FOUND", "Account not found"));
          return;
        }

        res.status(200).json({ profile: updated });
      } catch (err) {
        next(err);
      }
    });
  }

  return router;
}
