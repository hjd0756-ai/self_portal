export class PortalError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    options?: ErrorOptions,
  ) {
    super(message, options)
    this.name = new.target.name
  }
}

export class ValidationError extends PortalError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 'VALIDATION_ERROR', options)
  }
}

export class NotFoundError extends PortalError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 'NOT_FOUND', options)
  }
}

export class ConflictError extends PortalError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, 'CONFLICT', options)
  }
}
