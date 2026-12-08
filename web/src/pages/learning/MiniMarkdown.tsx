import type { ReactNode } from "react";

// Backend learning logs are markdown files. Rendered as React text nodes only (never as HTML), so nothing in a log can inject markup.
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    out.push(
      t.startsWith("**") ? (
        <b key={`${key}-${i++}`} className="text-foreground">{t.slice(2, -2)}</b>
      ) : (
        <code key={`${key}-${i++}`} className="rounded bg-muted px-1 font-mono text-[11px]">{t.slice(1, -1)}</code>
      ),
    );
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const cells = (line: string) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
const isDivider = (line: string) => /^\s*\|?\s*:?-{2,}/.test(line) && /^[\s|:-]+$/.test(line);

export default function MiniMarkdown({ text }: { text: string }) {
  const lines = String(text ?? "").replace(/\r/g, "").split("\n");
  const at = (n: number): string => lines[n] ?? "";
  const blocks: ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = at(i);
    const k = `b${i}`;
    if (!line.trim()) {
      i++;
      continue;
    }
    if (line.trim().startsWith("|")) {
      const rows: string[] = [];
      while (i < lines.length && at(i).trim().startsWith("|")) rows.push(at(i++));
      const hasHead = rows.length > 1 && isDivider(rows[1] ?? "");
      const head = hasHead ? cells(rows[0] ?? "") : null;
      const body = (hasHead ? rows.slice(2) : rows).filter((r) => !isDivider(r)).map(cells);
      blocks.push(
        <div key={k} className="my-2 overflow-x-auto">
          <table className="w-full border-collapse text-[11px]">
            {head && (
              <thead>
                <tr>{head.map((c, j) => <th key={j} className="border-b border-border px-2 py-1 text-left font-semibold text-muted-foreground">{inline(c, `${k}h${j}`)}</th>)}</tr>
              </thead>
            )}
            <tbody>
              {body.map((r, ri) => (
                <tr key={ri}>{r.map((c, j) => <td key={j} className="border-b border-border/50 px-2 py-1 align-top">{inline(c, `${k}r${ri}c${j}`)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) {
      blocks.push(<div key={k} className="mt-3 mb-1 text-xs font-bold uppercase tracking-wide text-foreground">{inline(h[2] ?? "", k)}</div>);
      i++;
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(at(i))) items.push(at(i++).replace(/^\s*([-*]|\d+\.)\s+/, ""));
      blocks.push(
        <ul key={k} className="my-1 list-disc space-y-0.5 pl-5">
          {items.map((t, j) => <li key={j}>{inline(t, `${k}l${j}`)}</li>)}
        </ul>,
      );
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && at(i).trim() && !/^(#{1,6}\s|\s*\||\s*([-*]|\d+\.)\s)/.test(at(i))) para.push(at(i++).trim());
    if (!para.length) para.push(at(i++).trim());
    blocks.push(<p key={k} className="my-1">{inline(para.join(" "), k)}</p>);
  }
  return <div className="text-xs leading-relaxed text-muted-foreground">{blocks}</div>;
}
