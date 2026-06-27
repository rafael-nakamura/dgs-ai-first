export class ValidationError extends Error {
  readonly statusCode = 400;
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends Error {
  readonly statusCode = 404;
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'NotFoundError';
  }
}

export class UpstreamError extends Error {
  readonly statusCode = 502;
  constructor(
    message: string,
    readonly upstreamStatusCode?: number,
    options?: ErrorOptions
  ) {
    super(message, options);
    this.name = 'UpstreamError';
  }
}

export class ContextBudgetError extends Error {
  readonly statusCode = 422;
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ContextBudgetError';
  }
}
