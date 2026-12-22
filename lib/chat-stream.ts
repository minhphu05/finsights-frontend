import type { ChartSpec } from '@/components/chat-chart';

export type Answer = { answer: string; charts?: ChartSpec[] | null };

type Handlers = { onSession: (sessionId: string) => void; onProgress: (label: string) => void };

const TOOL_LABELS: Record<string, string> = {
  get_market_index_candles: 'Đang lấy dữ liệu chỉ số…',
  search_news: 'Đang tìm tin tức…',
  search_news_content: 'Đang đọc nội dung tin…',
  get_news_article: 'Đang mở bài viết…',
  count_news: 'Đang thống kê tin…',
  resolve_security: 'Đang tra mã cổ phiếu…',
  calculate: 'Đang tính toán…',
};

/** The gateway answers errors as `message`, the AI service as `detail`. */
function failure(status: number, body: any) {
  if (status === 429) {
    const resetsAt = new Date(body?.detail?.resets_at ?? '');
    return Number.isNaN(resetsAt.getTime())
      ? 'Bạn đã hết hạn mức sử dụng trợ lý.'
      : `Bạn đã hết hạn mức sử dụng trợ lý, dùng lại được lúc ${resetsAt.toLocaleString('vi-VN', { timeStyle: 'short', dateStyle: 'short' })}.`;
  }
  if (status === 401) return 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.';
  if (status === 504) return 'Trợ lý trả lời quá lâu, bạn thử hỏi hẹp hơn.';
  if (status < 500 && typeof body?.message === 'string') return body.message;
  return 'Trợ lý tạm thời không phản hồi.';
}

export class ChatError extends Error {
  constructor(readonly status: number, body?: unknown) {
    super(failure(status, body));
  }
}

/** Sends one question and follows its Server-Sent Events until the verified answer. */
export async function streamChat(message: string, sessionId: string, handlers: Handlers): Promise<Answer> {
  const response = await fetch('/api/chat/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, session_id: sessionId }),
  });
  if (!response.ok || !response.body) throw new ChatError(response.status, await response.json().catch(() => ({})));

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value.replace(/\r/g, '');
    const blocks = buffer.split('\n\n');
    buffer = blocks.pop() ?? '';
    for (const block of blocks) {
      const lines = block.split('\n');
      const event = lines.find((line) => line.startsWith('event:'))?.slice(6).trim();
      const raw = lines.filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trimStart()).join('\n');
      if (!event || !raw) continue; // keep-alive comments
      const data = JSON.parse(raw);
      if (event === 'session') handlers.onSession(data.session_id);
      else if (event === 'compacting') handlers.onProgress('Đang tóm tắt hội thoại trước…');
      else if (event === 'tool_start') handlers.onProgress(TOOL_LABELS[data.name] ?? 'Đang tra cứu dữ liệu…');
      else if (event === 'tool_end') handlers.onProgress('Đang soạn câu trả lời…');
      else if (event === 'verifying') handlers.onProgress('Đang kiểm chứng số liệu…');
      else if (event === 'retrying') handlers.onProgress('Đang sửa lại câu trả lời…');
      else if (event === 'error') throw new ChatError(data.status, data);
      else if (event === 'answer') return data as Answer;
    }
  }
  throw new ChatError(502);
}
