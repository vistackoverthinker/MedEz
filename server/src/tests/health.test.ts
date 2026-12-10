import request from "supertest";
import { describe, expect, it } from "vitest";
import { healthResponseSchema } from "@medez/shared";
import { createApp } from "../app.js";

describe("GET /api/v1/health", () => {
  it("returns structured health status when database is disconnected", async () => {
    const app = createApp({
      clientUrl: "http://localhost:5173",
      nodeEnv: "test"
    });

    const response = await request(app).get("/api/v1/health");

    expect(response.status).toBe(200);
    const parsed = healthResponseSchema.parse(response.body);
    expect(parsed.service).toBe("medez-api");
    expect(parsed.status).toBe("degraded");
    expect(parsed.database).toBe("disconnected");
  });
});
