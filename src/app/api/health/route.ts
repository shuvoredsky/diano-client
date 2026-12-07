import { NextResponse } from 'next/server';

export function GET() {
  return NextResponse.json({
    success: true,
    service: 'diano-client',
    timestamp: new Date().toISOString(),
  });
}
