import { z } from "zod";
import { AppError } from "./errors.js";

export interface ContentCursor {
  publishedAt: string;
  id: string;
}

const cursorPayloadSchema = z.object({
  publishedAt: z.iso.datetime(),
  id: z.string().trim().min(1).max(64),
});

export function encodeCursor(cursor: ContentCursor): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

export function decodeCursor(raw: string): ContentCursor {
  try {
    const decoded = Buffer.from(raw, "base64url").toString("utf8");
    const json: unknown = JSON.parse(decoded);
    const parsed = cursorPayloadSchema.safeParse(json);
    if (!parsed.success) {
      throw new Error("Invalid cursor shape");
    }
    return parsed.data;
  } catch {
    throw new AppError(400, "INVALID_CURSOR", "Invalid pagination cursor");
  }
}
