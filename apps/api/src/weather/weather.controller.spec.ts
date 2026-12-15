import { Test, TestingModule } from "@nestjs/testing";
import { WeatherController } from "./weather.controller.js";
import { WeatherService } from "./weather.service.js";
import { OpenMeteoService } from "../open-meteo/open-meteo.service.js";

describe("WeatherController", () => {
  let controller: WeatherController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [WeatherController],
      providers: [WeatherService, { provide: OpenMeteoService, useValue: {} }],
    }).compile();

    controller = module.get<WeatherController>(WeatherController);
  });

  it("should be defined", () => {
    expect(controller).toBeDefined();
  });
});
