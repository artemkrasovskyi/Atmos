import { afterEach, describe, expect, it, vi } from "vitest";
import { AUTH_MARKER_KEY } from "./config";
import { createMockSource } from "./mock-source";
import { IDENTITIES } from "./identities";
import { AuthError, type AuthSource, type Scenario } from "./types";

const memory = (seed: Record<string, string> = {}) => {
  const data = new Map(Object.entries(seed));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
};
const marker = (id: string) => JSON.stringify({ v: 1, identityId: id });
const creds = { email: "someone@example.com", password: "sentinel-password-123" };

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("default source selection", () => {
  const load = async (mode: string) => {
    vi.stubEnv("MODE", mode);
    vi.resetModules();
    return (await import("./source")).loadAuthSource();
  };
  it("resolves the mock source in an ordinary production build with no flag", async () => {
    const source = await load("production");
    for (const op of ["signIn", "signUp", "signInWithGoogle", "getSession", "signOut"] as const) {
      expect(typeof source[op]).toBe("function");
    }
  });
  it("ignores a window scenario callback outside the e2e profile", async () => {
    const calls: unknown[] = [];
    (window as unknown as { __atmosAuthFixture: Scenario }).__atmosAuthFixture = (r) => void calls.push(r);
    const source = await load("production");
    localStorage.clear();
    await expect(source.signIn(creds)).resolves.toMatchObject({ id: IDENTITIES["demo-email"].id });
    expect(calls).toEqual([]);
    delete (window as unknown as { __atmosAuthFixture?: Scenario }).__atmosAuthFixture;
    localStorage.clear();
  });
  it("consumes the window scenario only in the e2e profile", async () => {
    const calls: unknown[] = [];
    (window as unknown as { __atmosAuthFixture: Scenario }).__atmosAuthFixture = (r) => {
      calls.push(r);
      return { outcome: "service-error" };
    };
    const source = await load("e2e");
    await expect(source.signIn(creds)).rejects.toMatchObject({ code: "service-error" });
    expect(calls).toHaveLength(1);
    delete (window as unknown as { __atmosAuthFixture?: Scenario }).__atmosAuthFixture;
  });
});

describe("marker handling", () => {
  it("restores an allowlisted identity", async () => {
    const s = createMockSource({ storage: () => memory({ [AUTH_MARKER_KEY]: marker("demo-google") }) });
    expect(await s.getSession()).toEqual({ status: "authenticated", user: IDENTITIES["demo-google"] });
  });

  it.each([["not json"], [marker("someone-else")], [JSON.stringify({ v: 2, identityId: "demo-email" })]])(
    "treats invalid marker %s as guest and removes it",
    async (raw) => {
      const st = memory({ [AUTH_MARKER_KEY]: raw });
      expect(await createMockSource({ storage: () => st }).getSession()).toEqual({ status: "guest" });
      expect(st.data.has(AUTH_MARKER_KEY)).toBe(false);
    },
  );

  it("returns guest and clears the marker for an expired lookup", async () => {
    const st = memory({ [AUTH_MARKER_KEY]: marker("demo-email") });
    const s = createMockSource({ storage: () => st, scenario: () => ({ outcome: "expired" }) });
    expect(await s.getSession()).toEqual({ status: "guest" });
    expect(st.data.size).toBe(0);
  });

  it("persists only the identity reference, never submitted values", async () => {
    const st = memory();
    await createMockSource({ storage: () => st }).signIn(creds);
    expect([...st.data.entries()]).toEqual([[AUTH_MARKER_KEY, marker("demo-email")]]);
    expect(JSON.stringify([...st.data])).not.toContain("sentinel");
  });
});

describe("storage failure", () => {
  const broken = {
    getItem: () => {
      throw new Error("denied");
    },
    setItem: () => {
      throw new Error("denied");
    },
    removeItem: () => {
      throw new Error("denied");
    },
  };
  it("fails scoped for lookup, sign-in and sign-out", async () => {
    const s = createMockSource({ storage: () => broken });
    for (const run of [() => s.getSession(), () => s.signIn(creds), () => s.signOut()]) {
      await expect(run()).rejects.toMatchObject({ code: "storage-error" });
    }
  });
  it("does not report sign-out success when the marker survives", async () => {
    const st = { ...memory({ [AUTH_MARKER_KEY]: marker("demo-email") }), removeItem: () => undefined };
    await expect(createMockSource({ storage: () => st }).signOut()).rejects.toBeInstanceOf(AuthError);
  });
});

describe("cancellation and outcomes", () => {
  it("does not write the marker when cancelled before the scheduled result", async () => {
    const st = memory();
    let release!: () => void;
    const scenario: Scenario = () => new Promise((r) => (release = () => r({ outcome: "ok" })));
    const controller = new AbortController();
    const pending = createMockSource({ storage: () => st, scenario }).signIn(creds, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    release();
    await Promise.resolve();
    expect(st.data.size).toBe(0);
  });

  it("maps scenario outcomes to typed failures", async () => {
    for (const code of [
      "invalid-credentials",
      "duplicate-account",
      "cancelled",
      "provider-failed",
      "service-error",
    ] as const) {
      const s = createMockSource({ storage: () => memory(), scenario: () => ({ outcome: code }) });
      await expect(s.signIn(creds)).rejects.toMatchObject({ code });
    }
  });

  it("counts calls per operation for the driver", async () => {
    const seen: number[] = [];
    const s = createMockSource({ storage: () => memory(), scenario: (r) => void seen.push(r.call) });
    await s.signIn(creds);
    await s.signIn(creds);
    await s.signUp({ ...creds, name: "N" });
    expect(seen).toEqual([1, 2, 1]);
  });
});

describe("substitute source", () => {
  it("is deterministic against the AuthSource interface", async () => {
    const substitute: AuthSource = {
      signIn: async () => IDENTITIES["demo-email"],
      signUp: async () => IDENTITIES["demo-email"],
      signInWithGoogle: async () => IDENTITIES["demo-google"],
      getSession: async () => ({ status: "guest" }),
      signOut: async () => undefined,
    };
    expect((await substitute.signInWithGoogle()).provider).toBe("google");
    expect(await substitute.getSession()).toEqual({ status: "guest" });
  });
});
