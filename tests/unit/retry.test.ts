import { describe, expect, it } from "vitest";
import { isRetryableStatus, parseRetryAfter, retryDelayMs } from "../../src/discovery/retry";

const noJitter = () => 0;

describe("parseRetryAfter", () => {
  it("reads a number of seconds", () => {
    expect(parseRetryAfter("1")).toBe(1);
    expect(parseRetryAfter("30")).toBe(30);
  });

  it("reads an HTTP date relative to now", () => {
    const now = Date.parse("2026-01-01T00:00:00Z");
    expect(parseRetryAfter("Thu, 01 Jan 2026 00:00:05 GMT", now)).toBe(5);
    expect(parseRetryAfter("Wed, 31 Dec 2025 23:59:00 GMT", now)).toBe(0);
  });

  it("is null when the header is missing or unreadable", () => {
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("soon")).toBeNull();
  });
});

describe("retryDelayMs", () => {
  it("grows with each retry when the server names no wait", () => {
    expect(retryDelayMs(1, null, noJitter)).toBe(1000);
    expect(retryDelayMs(2, null, noJitter)).toBe(2000);
    expect(retryDelayMs(9, null, noJitter)).toBe(5000);
  });

  it("never waits less than the server asked for", () => {
    expect(retryDelayMs(1, 3, noJitter)).toBe(3000);
    expect(retryDelayMs(4, 1, noJitter)).toBe(4000);
  });

  it("gives up when the server asks for a long wait", () => {
    expect(retryDelayMs(1, 60, noJitter)).toBeNull();
  });

  it("adds a little jitter so retries do not line up", () => {
    expect(retryDelayMs(1, null, () => 1)).toBe(1250);
  });
});

describe("isRetryableStatus", () => {
  it("retries rate limits and server errors only", () => {
    expect([429, 500, 502, 503].every(isRetryableStatus)).toBe(true);
    expect([400, 401, 404].some(isRetryableStatus)).toBe(false);
  });
});
