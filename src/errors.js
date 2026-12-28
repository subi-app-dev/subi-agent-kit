export const EXIT = { ok: 0, usage: 2, auth: 3, rateLimited: 4, request: 5 };

export class CliError extends Error {
  constructor(message, exitCode) {
    super(message);
    this.exitCode = exitCode;
  }
}

export const usageError = (message) => new CliError(message, EXIT.usage);
export const authError = (message) => new CliError(message, EXIT.auth);
export const rateLimitError = (message) => new CliError(message, EXIT.rateLimited);
export const requestError = (message) => new CliError(message, EXIT.request);

export function redact(text, secret) {
  if (!secret) return String(text);
  return String(text).split(secret).join('[redacted]');
}
