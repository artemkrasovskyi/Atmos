import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import type { ConditionArt } from "./condition";
import { WeatherIllustration } from "./weather-illustration";

const ALL_ARTS: ConditionArt[] = [
  "sun",
  "partly",
  "cloud",
  "fog",
  "drizzle",
  "freezing-drizzle",
  "rain",
  "freezing-rain",
  "snow",
  "snow-grains",
  "rain-showers",
  "snow-showers",
  "storm",
  "hail",
  "unknown",
];

const refsOf = (svg: Element) =>
  [...svg.querySelectorAll("*")].flatMap((element) =>
    ["fill", "stroke", "clip-path"]
      .map((attribute) => element.getAttribute(attribute))
      .filter((value): value is string => value !== null && value.startsWith("url(#"))
      .map((value) => value.slice("url(#".length, -1)),
  );

describe("WeatherIllustration", () => {
  it.each(ALL_ARTS)("renders %s as one self-contained decorative SVG", (art) => {
    const { container } = render(<WeatherIllustration art={art} />);
    const svg = container.querySelector("svg");
    expect(svg).toBeTruthy();
    expect(svg!.getAttribute("aria-hidden")).toBe("true");
    expect(svg!.getAttribute("data-art")).toBe(art);
    expect(svg!.querySelector("title")).toBeNull();
    expect(container.querySelector('[role="img"]')).toBeNull();
    const ids = new Set([...svg!.querySelectorAll("[id]")].map((element) => element.id));
    const refs = refsOf(svg!);
    if (art !== "unknown") expect(refs.length).toBeGreaterThan(0);
    for (const ref of refs) expect(ids.has(ref), `${art} references its own ${ref}`).toBe(true);
  });

  it("gives multiple SVG instances independent gradient, clip and snow IDs", () => {
    const { container } = render(
      <div>
        <WeatherIllustration art="partly" />
        <WeatherIllustration art="rain" />
      </div>,
    );
    const svgs = [...container.querySelectorAll("svg")];
    expect(svgs).toHaveLength(2);
    const ids = svgs.flatMap((svg) => [...svg.querySelectorAll("[id]")].map((element) => element.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const svg of svgs) {
      const ownIds = new Set([...svg.querySelectorAll("[id]")].map((element) => element.id));
      for (const ref of refsOf(svg)) expect(ownIds.has(ref)).toBe(true);
    }
  });

  it("paints the approved palette families", () => {
    const markup = (art: ConditionArt) => render(<WeatherIllustration art={art} />).container.innerHTML;

    const partly = markup("partly");
    for (const color of ["#FAFCFF", "#DDE8F3", "#A3B5CB", "#FFF2BA", "#F6D680", "#E5A54F"]) {
      expect(partly).toContain(color);
    }
    expect(partly).toContain('stroke-opacity="0.65"');

    expect(markup("rain")).toContain("#8CCFF3");
    expect(markup("drizzle")).toContain("#8CCFF3");
    expect(markup("rain-showers")).toContain("#8CCFF3");
    expect(markup("fog")).toContain("#A8BED6");
    for (const art of ["freezing-drizzle", "freezing-rain", "hail"] as const) {
      expect(markup(art)).toContain("#CDE8FF");
    }
    for (const art of ["snow", "snow-grains", "snow-showers"] as const) {
      expect(markup(art)).toContain("#EDF7FF");
      expect(markup(art)).toContain("#ACCAE4");
    }
    for (const art of ["storm", "hail"] as const) {
      expect(markup(art)).toContain("#FFD56A");
      expect(markup(art)).toContain("#E7A846");
    }
    const unknown = markup("unknown");
    expect(unknown).toContain("#9DB1C8");
    expect(unknown).toContain('fill="none"');
  });
});
