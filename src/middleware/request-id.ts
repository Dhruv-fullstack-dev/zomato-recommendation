import type { NextRequest } from 'next/server';

export function generateRequestId(): string {
  return `req_${crypto.randomUUID().replace(/-/g, '')}`;
}

export function getClientIp(request: NextRequest): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    request.headers.get('x-real-ip') ??
    'unknown'
  );
}
