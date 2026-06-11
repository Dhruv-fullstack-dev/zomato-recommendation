export function logRequest(
  requestId: string,
  method: string,
  path: string,
  statusCode: number,
  durationMs: number,
): void {
  const level = statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info';
  console[level](
    JSON.stringify({
      requestId,
      method,
      path,
      statusCode,
      durationMs,
      timestamp: new Date().toISOString(),
    }),
  );
}
