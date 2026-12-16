/** The upstream service is busy, rate limiting, timing out or unreachable; worth trying again. */
export class MbUnavailableError extends Error {
  constructor(
    message: string,
    readonly retryAfterSec = 2,
  ) {
    super(message);
    this.name = "MbUnavailableError";
  }
}

/** The upstream service answered, and the entity does not exist. */
export class MbNotFoundError extends Error {
  constructor(message = "not found") {
    super(message);
    this.name = "MbNotFoundError";
  }
}

export const isUnavailable = (err: unknown): err is MbUnavailableError =>
  err instanceof MbUnavailableError;
export const isNotFound = (err: unknown): err is MbNotFoundError => err instanceof MbNotFoundError;
