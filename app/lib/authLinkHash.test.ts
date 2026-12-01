import { describe, expect, it } from "vitest";
import { parseAuthLinkHash } from "./authLinkHash";

describe("parseAuthLinkHash", () => {
  it("reads a recovery session from a dashboard-sent reset link", () => {
    expect(
      parseAuthLinkHash("#access_token=aaa&expires_in=3600&refresh_token=rrr&token_type=bearer&type=recovery"),
    ).toEqual({ kind: "session", accessToken: "aaa", refreshToken: "rrr", type: "recovery" });
  });

  it("reads a magic-link session", () => {
    expect(parseAuthLinkHash("#access_token=aaa&refresh_token=rrr&type=magiclink")).toMatchObject({
      kind: "session",
      type: "magiclink",
    });
  });

  it("accepts the fragment without its leading #", () => {
    expect(parseAuthLinkHash("access_token=aaa&refresh_token=rrr")).toEqual({
      kind: "session",
      accessToken: "aaa",
      refreshToken: "rrr",
      type: null,
    });
  });

  it("needs both tokens for a session", () => {
    expect(parseAuthLinkHash("#access_token=aaa&type=recovery")).toBeNull();
  });

  it("reads an expired link's error", () => {
    expect(
      parseAuthLinkHash("#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired"),
    ).toEqual({ kind: "error", code: "otp_expired", description: "Email link is invalid or has expired" });
  });

  it("ignores fragments that aren't from Supabase", () => {
    expect(parseAuthLinkHash("")).toBeNull();
    expect(parseAuthLinkHash("#section-2")).toBeNull();
  });
});
