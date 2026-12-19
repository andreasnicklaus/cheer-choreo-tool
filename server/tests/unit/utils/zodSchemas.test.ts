import {
  uuidParams,
  uuidParamsOptional,
  colorHex,
  nullableUuid,
  createTeamSchema,
  updateTeamSchema,
  createClubSchema,
  updateClubSchema,
  createSeasonSchema,
  createChoreoSchema,
} from "@/utils/zodSchemas";

describe("uuidParams", () => {
  it("accepts a valid UUID", () => {
    const result = uuidParams.safeParse({
      id: "550e8400-e29b-41d4-a716-446655440000",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid UUID string", () => {
    const result = uuidParams.safeParse({ id: "not-a-uuid" });
    expect(result.success).toBe(false);
  });

  it("rejects a missing id", () => {
    const result = uuidParams.safeParse({});
    expect(result.success).toBe(false);
  });

  it("rejects a non-string id", () => {
    const result = uuidParams.safeParse({ id: 123 });
    expect(result.success).toBe(false);
  });
});

describe("uuidParamsOptional", () => {
  it("accepts a valid UUID", () => {
    const result = uuidParamsOptional.safeParse({
      id: "550e8400-e29b-41d4-a716-446655440000",
    });
    expect(result.success).toBe(true);
  });

  it("accepts missing id", () => {
    const result = uuidParamsOptional.safeParse({});
    expect(result.success).toBe(true);
  });

  it("accepts explicit undefined id", () => {
    const result = uuidParamsOptional.safeParse({ id: undefined });
    expect(result.success).toBe(true);
  });

  it("rejects an invalid UUID string", () => {
    const result = uuidParamsOptional.safeParse({ id: "not-a-uuid" });
    expect(result.success).toBe(false);
  });
});

describe("colorHex", () => {
  it("accepts a valid 6-digit hex color with hash", () => {
    expect(colorHex.safeParse("#000000").success).toBe(true);
    expect(colorHex.safeParse("#FFFFFF").success).toBe(true);
    expect(colorHex.safeParse("#ffffff").success).toBe(true);
    expect(colorHex.safeParse("#a1b2c3").success).toBe(true);
    expect(colorHex.safeParse("#A1B2C3").success).toBe(true);
  });

  it("rejects hex colors without hash prefix", () => {
    const result = colorHex.safeParse("000000");
    expect(result.success).toBe(false);
  });

  it("rejects 3-digit hex colors", () => {
    const result = colorHex.safeParse("#FFF");
    expect(result.success).toBe(false);
  });

  it("rejects 8-digit hex colors", () => {
    const result = colorHex.safeParse("#000000FF");
    expect(result.success).toBe(false);
  });

  it("rejects hex colors with invalid characters", () => {
    const result = colorHex.safeParse("#GGGGGG");
    expect(result.success).toBe(false);
  });

  it("rejects empty string", () => {
    const result = colorHex.safeParse("");
    expect(result.success).toBe(false);
  });
});

describe("nullableUuid", () => {
  it("accepts a valid UUID", () => {
    const result = nullableUuid.safeParse(
      "550e8400-e29b-41d4-a716-446655440000",
    );
    expect(result.success).toBe(true);
    expect(result.data).toBe("550e8400-e29b-41d4-a716-446655440000");
  });

  it("accepts null and normalizes it to undefined", () => {
    const result = nullableUuid.safeParse(null);
    expect(result.success).toBe(true);
    expect(result.data).toBeUndefined();
  });

  it("accepts missing value", () => {
    const result = nullableUuid.safeParse(undefined);
    expect(result.success).toBe(true);
    expect(result.data).toBeUndefined();
  });

  it("rejects an invalid UUID string", () => {
    const result = nullableUuid.safeParse("not-a-uuid");
    expect(result.success).toBe(false);
  });
});

describe("create schemas with nullable ownerId", () => {
  const uuid = "550e8400-e29b-41d4-a716-446655440000";

  it("createTeamSchema accepts ownerId: null (issue #735)", () => {
    const result = createTeamSchema.safeParse({
      name: "Team",
      clubId: uuid,
      seasonId: uuid,
      ownerId: null,
    });
    expect(result.success).toBe(true);
    expect(result.data?.ownerId).toBeUndefined();
  });

  it("createTeamSchema accepts an omitted ownerId", () => {
    const result = createTeamSchema.safeParse({
      name: "Team",
      clubId: uuid,
      seasonId: uuid,
    });
    expect(result.success).toBe(true);
    expect(result.data?.ownerId).toBeUndefined();
  });

  it("createTeamSchema rejects an invalid ownerId", () => {
    const result = createTeamSchema.safeParse({
      name: "Team",
      clubId: uuid,
      seasonId: uuid,
      ownerId: "not-a-uuid",
    });
    expect(result.success).toBe(false);
  });

  it("createTeamSchema still rejects a null clubId", () => {
    const result = createTeamSchema.safeParse({
      name: "Team",
      clubId: null,
      seasonId: uuid,
      ownerId: null,
    });
    expect(result.success).toBe(false);
  });

  it("createClubSchema accepts ownerId: null", () => {
    const result = createClubSchema.safeParse({ name: "Club", ownerId: null });
    expect(result.success).toBe(true);
    expect(result.data?.ownerId).toBeUndefined();
  });

  it("createSeasonSchema accepts ownerId: null", () => {
    const result = createSeasonSchema.safeParse({
      name: "Season",
      year: 2026,
      ownerId: null,
    });
    expect(result.success).toBe(true);
    expect(result.data?.ownerId).toBeUndefined();
  });

  it("createChoreoSchema accepts ownerId: null", () => {
    const result = createChoreoSchema.safeParse({
      name: "Choreo",
      counts: 8,
      matType: "floor",
      seasonTeamId: uuid,
      ownerId: null,
    });
    expect(result.success).toBe(true);
    expect(result.data?.ownerId).toBeUndefined();
  });

  it("updateTeamSchema normalizes ownerId: null to undefined", () => {
    const result = updateTeamSchema.safeParse({ ownerId: null });
    expect(result.success).toBe(true);
    expect(result.data?.ownerId).toBeUndefined();
  });

  it("updateClubSchema accepts a partial payload without ownerId", () => {
    const result = updateClubSchema.safeParse({ name: "Renamed" });
    expect(result.success).toBe(true);
    expect(result.data).toEqual({ name: "Renamed" });
  });
});
