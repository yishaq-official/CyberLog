import { ObjectId, type Db } from "mongodb";
import { AppError } from "../../shared/errors.js";
import type { ProfileLinks, UpdateProfileInput } from "./schema.js";

export interface PublicAuthorProfile {
  handle: string;
  name: string;
  bio: string;
  image: string | null;
  specialties: string[];
  links: ProfileLinks;
  joinedAt: string | null;
}

export interface SelfProfileRecord {
  id: string;
  name: string;
  handle: string | null;
  bio: string;
  image: string | null;
  specialties: string[];
  links: ProfileLinks;
}

export interface ProfileStore {
  findPublicByHandle(handle: string): Promise<PublicAuthorProfile | null>;
  updateById(
    userId: string,
    patch: UpdateProfileInput,
  ): Promise<SelfProfileRecord | null>;
}

interface RawUserDoc {
  _id: ObjectId | string;
  name?: unknown;
  handle?: unknown;
  bio?: unknown;
  image?: unknown;
  specialties?: unknown;
  links?: unknown;
  isBanned?: unknown;
  createdAt?: unknown;
}

function toLinks(raw: unknown): ProfileLinks {
  if (!raw || typeof raw !== "object") return {};
  const obj = raw as Record<string, unknown>;
  const links: ProfileLinks = {};
  if (typeof obj["github"] === "string") links.github = obj["github"];
  if (typeof obj["website"] === "string") links.website = obj["website"];
  if (typeof obj["x"] === "string") links.x = obj["x"];
  return links;
}

function toSpecialties(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === "string");
}

function toPublicAuthor(doc: RawUserDoc): PublicAuthorProfile | null {
  if (doc.isBanned === true || typeof doc.handle !== "string") {
    return null;
  }

  let joinedAt: string | null = null;
  if (doc.createdAt instanceof Date) {
    joinedAt = doc.createdAt.toISOString();
  } else if (typeof doc.createdAt === "string") {
    joinedAt = doc.createdAt;
  }

  return {
    handle: doc.handle,
    name: typeof doc.name === "string" ? doc.name : "",
    bio: typeof doc.bio === "string" ? doc.bio : "",
    image: typeof doc.image === "string" ? doc.image : null,
    specialties: toSpecialties(doc.specialties),
    links: toLinks(doc.links),
    joinedAt,
  };
}

function toSelfProfile(doc: RawUserDoc): SelfProfileRecord {
  return {
    id: String(doc._id),
    name: typeof doc.name === "string" ? doc.name : "",
    handle: typeof doc.handle === "string" ? doc.handle : null,
    bio: typeof doc.bio === "string" ? doc.bio : "",
    image: typeof doc.image === "string" ? doc.image : null,
    specialties: toSpecialties(doc.specialties),
    links: toLinks(doc.links),
  };
}

function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: unknown }).code === 11000
  );
}

export async function ensureProfileIndexes(db: Db): Promise<void> {
  await db
    .collection("user")
    .createIndex(
      { handle: 1 },
      { unique: true, sparse: true, name: "user_handle_unique_sparse" },
    );
}

export function createMongoProfileStore(db: Db): ProfileStore {
  const users = db.collection<RawUserDoc>("user");

  return {
    async findPublicByHandle(handle) {
      const doc = await users.findOne({ handle, isBanned: { $ne: true } });
      if (!doc) return null;
      return toPublicAuthor(doc);
    },

    async updateById(userId, patch) {
      const idFilter = ObjectId.isValid(userId) ? new ObjectId(userId) : userId;

      // Explicit field allowlist — never spread raw patch directly
      const setFields: Record<string, unknown> = { updatedAt: new Date() };
      if (patch.name !== undefined) setFields["name"] = patch.name;
      if (patch.handle !== undefined) setFields["handle"] = patch.handle;
      if (patch.bio !== undefined) setFields["bio"] = patch.bio;
      if (patch.specialties !== undefined) {
        setFields["specialties"] = patch.specialties;
      }
      if (patch.links !== undefined) setFields["links"] = patch.links;

      try {
        const updated = await users.findOneAndUpdate(
          { _id: idFilter },
          { $set: setFields },
          { returnDocument: "after" },
        );
        if (!updated) return null;
        return toSelfProfile(updated);
      } catch (err) {
        if (isDuplicateKeyError(err)) {
          throw new AppError(409, "HANDLE_TAKEN", "This handle is already in use");
        }
        throw err;
      }
    },
  };
}
