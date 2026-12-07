'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { duration, money, percent } from './retrieval-results';
import type { AgentRun } from '@/lib/admin-actions';
import { Badge, Segmented, button, download, panel, td, th } from './ui';

export const when = (run: AgentRun) => new Date(run.created_at).toLocaleString('vi-VN');
const count = (v: number) => v.toLocaleString('vi-VN');
const RATES = [
  ['correct_rate', 'Đúng đáp án', 'Chỉ tính câu có reference'],
  ['grounded_rate', 'Bám nguồn', 'Mọi dữ kiện đều có trong kết quả tool'],
  ['relevant_rate', 'Trọng tâm', 'Trả lời đúng điều được hỏi'],
  ['check_rate', 'Kiểm tra code', 'expect_tools và các điều kiện khác của câu hỏi'],
  ['verifier_rate', 'Verifier', 'Số và ngày được verifier chấp nhận (không tính vào đạt)'],
] as const;

/** One run: a row per model, then the questions of the selected model. */
export default function AgentResults({ run, onExport }: { run: AgentRun; onExport: (run: AgentRun) => void }) {
  const [selectedId, setSelectedId] = useState('');
  const [onlyFailed, setOnlyFailed] = useState(false);
  const selected = run.results.find((result) => result.id === selectedId) ?? run.results[0];

  if (!selected) return <p className={`${panel} mt-5 mb-0 p-5 text-xs leading-6`}>{run.error ?? 'Lần chạy này chưa có kết quả nào.'}</p>;

  const cases = selected.cases.filter((row) => !onlyFailed || !row.passed);
  return (
    <section className="mt-5" aria-labelledby="agent-run">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="agent-run" className="m-0 text-[15px] font-medium">{run.dataset} · {when(run)}</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} onClick={() => download(`finsight-agent-${run.id}.json`, JSON.stringify(run, null, 2), 'application/json')}><Download size={14} strokeWidth={1.5} />Tải JSON</button>
          <button type="button" className={button} onClick={() => onExport(run)}><Download size={14} strokeWidth={1.5} />Xuất Excel</button>
        </div>
      </div>
      <p className="mt-3 mb-0 text-xs leading-6 text-foreground/70">Judge <span className="font-mono">{run.judge}</span> · cả lần chạy {duration(run.seconds)} · chi phí LLM {money(run.spend)} (chưa gồm embedding, rerank và Jev).</p>

      <div className={`${panel} mt-4 overflow-x-auto`}>
        <table className="w-full min-w-[960px] border-collapse text-xs tabular-nums">
          <thead className="border-b border-foreground/20"><tr><th className={th}>Model</th><th className={`${th} text-right`}>Đạt</th>{RATES.map(([key, label, help]) => <th key={key} className={`${th} text-right`} title={help}>{label}</th>)}<th className={`${th} text-right`} title="Câu không có câu trả lời hoặc không chấm được / lỗi tool">Lỗi / tool</th><th className={`${th} text-right`}>p50 / p95</th><th className={`${th} text-right`}>Token vào / ra</th><th className={`${th} text-right`}>Chi phí agent</th></tr></thead>
          <tbody>{run.results.map(({ id, summary }) => { const on = id === selected.id; return (
            <tr key={id} onClick={() => setSelectedId(id)} className={`cursor-pointer border-b border-foreground/10 last:border-b-0 ${on ? 'bg-foreground/10' : 'hover:bg-foreground/5'}`}>
              <td className={td}><button type="button" aria-pressed={on} className="text-left font-mono text-xs text-foreground">{id}</button></td>
              <td className={`${td} text-right font-medium whitespace-nowrap`}>{percent(summary.pass_rate)} <span className="font-normal text-foreground/55">({summary.passed}/{summary.cases})</span></td>
              {RATES.map(([key]) => <td key={key} className={`${td} text-right`}>{percent(summary[key])}</td>)}
              <td className={`${td} text-right`}>{summary.errors} / {summary.tool_errors}</td>
              <td className={`${td} text-right whitespace-nowrap`}>{duration(summary.p50)} / {duration(summary.p95)}</td>
              <td className={`${td} text-right whitespace-nowrap`}>{count(summary.input_tokens)} / {count(summary.output_tokens)}</td>
              <td className={`${td} text-right whitespace-nowrap`}>{money({ cost_usd: summary.cost_usd, estimated: false, usage: [] })}</td>
            </tr>
          ); })}</tbody>
        </table>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h3 className="m-0 text-[15px] font-medium">Từng câu · <span className="font-mono text-[13px]">{selected.id}</span></h3>
        <Segmented label="Lọc câu" value={onlyFailed ? 'failed' : 'all'} options={[['all', 'Tất cả'], ['failed', 'Chỉ câu trượt']] as const} onChange={(v) => setOnlyFailed(v === 'failed')} />
      </div>
      <ol className={`${panel} mt-3 mb-0 list-none p-0`}>
        {cases.map((row) => (
          <li key={row.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-foreground/10 px-4 py-3 text-xs last:border-b-0">
            <div className="min-w-0 leading-5">
              <span className="block">{row.question}</span>
              <span className="mt-1 block text-[11px] text-foreground/60">{row.tools.length ? row.tools.join(' → ') : 'không gọi tool'} · {duration(row.seconds)}{row.verified === false && ' · verifier không đạt'}{row.tool_errors > 0 && ` · ${row.tool_errors} lỗi tool`}</span>
              {row.error && <span className="mt-1 block text-red-800 dark:text-red-300">{row.error}</span>}
              {row.failed_checks.length > 0 && <span className="mt-1 block text-red-800 dark:text-red-300">{row.failed_checks.join(' · ')}</span>}
              {row.verdict?.reason && <span className="mt-1 block text-foreground/75">Judge: {row.verdict.reason}</span>}
              {row.answer && <details className="mt-1"><summary className="cursor-pointer text-[11px] text-foreground/60">Câu trả lời</summary><p className="mt-1 mb-0 whitespace-pre-wrap break-words text-foreground/80">{row.answer}</p></details>}
            </div>
            <Badge tone={row.passed ? 'good' : 'bad'}>{row.passed ? 'Đạt' : 'Trượt'}</Badge>
          </li>
        ))}
        {!cases.length && <li className="p-6 text-center text-xs text-foreground/65">Không có câu nào trượt.</li>}
      </ol>
    </section>
  );
}
