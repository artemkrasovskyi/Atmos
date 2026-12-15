import { afterAll, beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { cityDetailsSchema } from "@atmos/contracts";
import { WeatherController } from "./weather.controller.js";
import { WeatherService } from "./weather.service.js";
import { OpenMeteoService } from "../open-meteo/open-meteo.service.js";

const kyiv = {
  id: 703448,
  name: "Kyiv",
  latitude: 50.45,
  longitude: 30.52,
  country_code: "UA",
  timezone: "Europe/Kyiv",
  country: "Ukraine",
  admin1: "Kyiv City",
};

describe("GET /weather/city", () => {
  let app: INestApplication;
  const provider = {
    getCityById: jest.fn<(id: number) => Promise<unknown>>(),
    getForecast: jest.fn<(latitude: number, longitude: number) => Promise<unknown>>(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [WeatherController],
      providers: [WeatherService, { provide: OpenMeteoService, useValue: provider }],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it("returns validated details with coordinates and region for a matching id", async () => {
    provider.getCityById.mockResolvedValue(kyiv);
    const res = await request(app.getHttpServer()).get("/weather/city?id=703448").expect(200);
    expect(cityDetailsSchema.parse(res.body)).toMatchObject({
      id: 703448,
      latitude: 50.45,
      longitude: 30.52,
      region: "Kyiv City",
    });
    expect(provider.getCityById).toHaveBeenCalledWith(703448);
    expect(provider.getForecast).not.toHaveBeenCalled();
  });

  it("omits region when the provider has no admin area", async () => {
    const { admin1: _omit, ...noRegion } = kyiv;
    provider.getCityById.mockResolvedValue(noRegion);
    const res = await request(app.getHttpServer()).get("/weather/city?id=703448").expect(200);
    expect(res.body).not.toHaveProperty("region");
  });

  it.each(["invalid", "42abc", "", "0", "-5", "1.5"])(
    "rejects id=%s before reaching the provider",
    async (id: string) => {
      await request(app.getHttpServer()).get(`/weather/city?id=${id}`).expect(400);
      expect(provider.getCityById).not.toHaveBeenCalled();
    },
  );

  it("rejects a lookup that answers for a different city", async () => {
    provider.getCityById.mockResolvedValue(kyiv);
    await request(app.getHttpServer()).get("/weather/city?id=42").expect(502);
  });

  it("fails controlled when the provider returns invalid coordinates", async () => {
    provider.getCityById.mockResolvedValue({ ...kyiv, latitude: 999 });
    const res = await request(app.getHttpServer()).get("/weather/city?id=703448");
    expect(res.status).toBeGreaterThanOrEqual(500);
  });

  it("applies the same id check to the weather route", async () => {
    provider.getCityById.mockResolvedValue(kyiv);
    await request(app.getHttpServer()).get("/weather/weather?id=42").expect(502);
    expect(provider.getForecast).not.toHaveBeenCalled();
  });
});
