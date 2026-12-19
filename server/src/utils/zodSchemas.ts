import { z } from "zod";

export const uuidParams = z.object({ id: z.uuid() });
export const uuidParamsOptional = z.object({ id: z.uuid().optional() });

export const colorHex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

/**
 * UUID field that accepts `null` as "no value".
 *
 * Clients send `ownerId: null` when no owner was selected, which
 * `z.uuid().optional()` rejects with a 400. `null` is normalized to
 * `undefined` so it behaves exactly like an omitted field.
 */
export const nullableUuid = z
  .uuid()
  .nullish()
  .transform((value) => value ?? undefined);

export const createTeamSchema = z.object({
  name: z.string().min(1),
  clubId: z.uuid(),
  seasonId: z.uuid(),
  ownerId: nullableUuid,
});
export const updateTeamSchema = createTeamSchema.partial();

export const createClubSchema = z.object({
  name: z.string().min(1),
  ownerId: nullableUuid,
});
export const updateClubSchema = createClubSchema.partial();

export const createSeasonSchema = z.object({
  name: z.string().min(1),
  year: z.number().int(),
  ownerId: nullableUuid,
});

export const createChoreoSchema = z.object({
  name: z.string().min(1),
  counts: z.number().int().min(0),
  matType: z.string().min(1),
  seasonTeamId: z.uuid(),
  participants: z
    .array(z.object({ id: z.uuid(), color: colorHex.optional() }))
    .optional()
    .default([]),
  ownerId: nullableUuid,
});
export const updateChoreoSchema = createChoreoSchema.partial();
