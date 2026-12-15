import { Test, TestingModule } from "@nestjs/testing";
import { ConfigService } from "@nestjs/config";
import { getHttpClientToken } from "@nestjs/http-client";
import { OpenMeteoService } from "./open-meteo.service.js";

describe("OpenMeteoService", () => {
  let service: OpenMeteoService;

  beforeEach(async () => {
    const http = { get: async () => ({ data: {} }) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OpenMeteoService,
        { provide: getHttpClientToken("open-meteo-forecast"), useValue: http },
        { provide: getHttpClientToken("open-meteo-geocoding"), useValue: http },
        { provide: getHttpClientToken("open-meteo-air-quality"), useValue: http },
        { provide: ConfigService, useValue: { get: () => undefined } },
      ],
    }).compile();

    service = module.get<OpenMeteoService>(OpenMeteoService);
  });

  it("should be defined", () => {
    expect(service).toBeDefined();
  });
});
