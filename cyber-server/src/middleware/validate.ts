import type { z } from "zod";
import { AppError, type ErrorDetail } from "../shared/errors.js";

export function parseOrThrow<T extends z.ZodTypeAny>(
  schema: T,
  input: unknown,
  message = "Invalid request data",
): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const details: ErrorDetail[] = result.error.issues.map((issue) => ({
      path: issue.path.join(".") || "body",
      message: issue.message,
    }));
    throw new AppError(400, "VALIDATION_ERROR", message, details);
  }
  return result.data;
}
