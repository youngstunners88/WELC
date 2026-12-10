import { describe, expect, it } from "vitest";
import {
  looksLikeEmail,
  normalizeEmail,
  requestOrigin,
  resetRedirectUrl,
  safeNextPath,
  validateNewPassword,
} from "./password-reset";

describe("safeNextPath", () => {
  it("allows only the allow-listed internal path", () => {
    expect(safeNextPath("/reset-password")).toBe("/reset-password");
  });

  it.each([
    null,
    undefined,
    "",
    "/owner",
    "https://evil.example/reset-password",
    "//evil.example",
    "/reset-password?x=1",
    "/reset-password/../owner",
    "/\\evil.example",
    " /reset-password",
  ])("rejects %j", (raw) => {
    expect(safeNextPath(raw)).toBeNull();
  });
});

describe("validateNewPassword", () => {
  it("accepts a matching password of valid length", () => {
    expect(validateNewPassword("correct horse", "correct horse")).toBeNull();
  });

  it("rejects short passwords", () => {
    expect(validateNewPassword("short", "short")).toBe("tooShort");
  });

  it("rejects passwords over 72 bytes, counting UTF-8 bytes", () => {
    expect(validateNewPassword("a".repeat(73), "a".repeat(73))).toBe("tooLong");
    // 25 Hangul syllables = 75 bytes even though it is only 25 characters.
    const korean = "가".repeat(25);
    expect(validateNewPassword(korean, korean)).toBe("tooLong");
    expect(validateNewPassword("a".repeat(72), "a".repeat(72))).toBeNull();
  });

  it("rejects a mismatched confirmation", () => {
    expect(validateNewPassword("password-one", "password-two")).toBe("mismatch");
  });
});

describe("email helpers", () => {
  it("normalizes case and whitespace", () => {
    expect(normalizeEmail("  Teacher@Example.COM ")).toBe("teacher@example.com");
  });

  it("does a loose shape check", () => {
    expect(looksLikeEmail("a@b.co")).toBe(true);
    expect(looksLikeEmail("not-an-email")).toBe(false);
    expect(looksLikeEmail("a b@c.de")).toBe(false);
    expect(looksLikeEmail(`${"a".repeat(250)}@b.co`)).toBe(false);
  });
});

describe("redirect helpers", () => {
  it("builds the callback URL with the reset next path", () => {
    expect(resetRedirectUrl("https://welc.example/")).toBe(
      "https://welc.example/auth/callback?next=/reset-password"
    );
  });

  it("uses the request host, defaulting to https", () => {
    expect(requestOrigin("welc-git-x.vercel.app", null, "https://f")).toBe(
      "https://welc-git-x.vercel.app"
    );
    expect(requestOrigin("localhost:3000", "http", "https://f")).toBe(
      "http://localhost:3000"
    );
  });

  it("falls back when the host header is missing or malformed", () => {
    expect(requestOrigin(null, null, "https://fallback")).toBe("https://fallback");
    expect(requestOrigin("evil.com/path", null, "https://fallback")).toBe(
      "https://fallback"
    );
    expect(requestOrigin("a@evil.com", null, "https://fallback")).toBe(
      "https://fallback"
    );
  });
});
