// The browser's only way to the assistant: the token stays in this server's cookie.
import { userStream } from '@/lib/gateway';

export const maxDuration = 180;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body.message !== 'string') return Response.json({ message: 'Câu hỏi không hợp lệ.' }, { status: 400 });
  const upstream = await userStream('/ai/chat/stream', { message: body.message, session_id: String(body.session_id || '') }, request.signal);
  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      'Content-Type': upstream.headers.get('Content-Type') || 'application/json',
      // no-transform keeps Next from compressing, which would hold events back.
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}
