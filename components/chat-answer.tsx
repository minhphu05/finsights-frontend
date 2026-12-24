import { Fragment, type ReactNode } from 'react';
import { ArrowUpRight } from './icons';

// [label](http…), with the parentheses the assistant writes around it. URLs may hold one (…) pair.
const LINK = /\(\[([^\]]+)\]\((https?:\/\/(?:[^\s()]|\([^\s()]*\))+)\)\)|\[([^\]]+)\]\((https?:\/\/(?:[^\s()]|\([^\s()]*\))+)\)/g;
const BULLET = /^\s*[-*]\s+/;

function inline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const label = match[1] ?? match[3];
    nodes.push(
      text.slice(last, match.index),
      <a key={match.index} href={match[2] ?? match[4]} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 whitespace-nowrap font-medium underline underline-offset-4 hover:text-foreground">
        {label.toLowerCase() === 'link' ? 'Xem bài' : label}<ArrowUpRight size={13} strokeWidth={1.5} aria-hidden="true" />
      </a>,
    );
    last = match.index + match[0].length;
  }
  nodes.push(text.slice(last));
  return nodes;
}

/** Renders the only Markdown the assistant is told to write: bullet lists and links. */
export default function ChatAnswer({ text }: { text: string }) {
  const blocks: { list: boolean; lines: string[] }[] = [];
  let open = false;
  for (const line of text.split('\n')) {
    if (!line.trim()) { open = false; continue; }
    const list = BULLET.test(line);
    const previous = blocks[blocks.length - 1];
    // Blank lines split paragraphs, not the items of one list.
    if (previous && previous.list === list && (open || list)) previous.lines.push(line);
    else blocks.push({ list, lines: [line] });
    open = true;
  }
  return (
    <div className="flex flex-col gap-4">
      {blocks.map((block, index) => block.list
        ? <ul key={index} className="flex list-disc flex-col gap-2 pl-5">{block.lines.map((line, item) => <li key={item}>{inline(line.replace(BULLET, ''))}</li>)}</ul>
        : <p key={index}>{block.lines.map((line, item) => <Fragment key={item}>{item > 0 && <br />}{inline(line)}</Fragment>)}</p>)}
    </div>
  );
}
