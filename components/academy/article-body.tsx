import type { ReactNode } from "react";

/** Bold and links only. Text is always rendered by React, so article content can never inject markup. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/).map((part, n) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={n}>{part.slice(2, -2)}</strong>;
    const link = part.match(/^\[([^\]]+)\]\((\/[^)\s]*|https:\/\/[^)\s]+)\)$/);
    return link ? <a key={n} href={link[2]} className="underline underline-offset-4" {...(link[2].startsWith("http") ? { rel: "noopener noreferrer", target: "_blank" } : {})}>{link[1]}</a> : part;
  });
}
/** Renders the small Markdown subset our articles use: headings, paragraphs, lists, bold and links. */
export function ArticleBody({ content }: { content: string }) {
  const blocks = content.replace(/\r/g, "").trim().split(/\n{2,}/);
  return (
    <div className="max-w-[68ch] space-y-5 text-[17px] leading-relaxed">
      {blocks.map((b, n) => {
        const lines = b.split("\n");
        if (b.startsWith("### ")) return <h3 key={n} className="pt-2 text-lg font-semibold">{inline(b.slice(4))}</h3>;
        if (b.startsWith("## ")) return <h2 key={n} className="pt-4 text-2xl font-semibold tracking-tight">{inline(b.slice(3))}</h2>;
        if (lines.every((l) => l.startsWith("- "))) return <ul key={n} className="list-disc space-y-2 pl-6 marker:text-soft">{lines.map((l, i) => <li key={i}>{inline(l.slice(2))}</li>)}</ul>;
        if (lines.every((l) => /^\d+\. /.test(l))) return <ol key={n} className="list-decimal space-y-2 pl-6 marker:text-soft">{lines.map((l, i) => <li key={i}>{inline(l.replace(/^\d+\. /, ""))}</li>)}</ol>;
        return <p key={n}>{inline(b.replaceAll("\n", " "))}</p>;
      })}
    </div>
  );
}
