import { timingSafeEqual } from 'node:crypto';

export function authorise(request: Request): Response | null {
  const token = process.env.AGENTIBE_SEARCH_TOKEN;
  if (!token || Buffer.byteLength(token, 'utf8') < 32) {
    return Response.json({ error: 'Adapter token is not configured' }, { status: 503 });
  }
  const expected = Buffer.from('Bearer ' + token, 'utf8');
  const supplied = Buffer.from(request.headers.get('authorization') ?? '', 'utf8');
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return Response.json({ error: 'Unauthorised' }, { status: 401 });
  }
  return null;
}

export function mappingRequired(): Response {
  return Response.json(
    { error: 'Real supplier catalogue or business-information mapping is required' },
    { status: 503, headers: { 'Cache-Control': 'no-store' } }
  );
}
