export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const badRequest = (code: string, message: string) => new ApiError(400, code, message);
export const unauthorized = (message = "Authentication required") => new ApiError(401, "UNAUTHORIZED", message);
export const forbidden = (message = "You do not have permission to perform this action") => new ApiError(403, "FORBIDDEN", message);
export const notFound = (code = "NOT_FOUND", message = "Resource not found") => new ApiError(404, code, message);
export const conflict = (code = "CONFLICT", message = "Resource already exists") => new ApiError(409, code, message);
