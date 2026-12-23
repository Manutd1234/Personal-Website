import { Code2, FileText, Lock } from "lucide-react";
import type { ProjectSource } from "./BookCarousel";

export const isReport = (url: string) => /\.pdf(?:$|[?#])/i.test(url);

/** Private repositories answer visitors with "not found", so they are named, not linked. */
export default function ProjectSourceLink({ source, title }: { source: ProjectSource; title: string }) {
  const report = isReport(source.url);
  const kind = report ? "Case study" : "Source code";
  const label = source.label?.replace(/\s*\(private\)/i, "") || kind;
  if (source.visibility === "private") {
    return (
      <div className="min-w-0 py-2 text-sm">
        <p className="flex items-center gap-2 font-semibold text-stone-700 dark:text-stone-200">
          <Lock size={15} className="shrink-0" aria-hidden="true" />
          {label}
        </p>
        <p className="mt-0.5 pl-6 text-xs font-medium text-stone-600 dark:text-stone-300">Private repository</p>
      </div>
    );
  }
  const Icon = report ? FileText : Code2;
  return (
    <div className="min-w-0">
      <a
        aria-label={`${label}: ${title}, opens in a new tab`}
        className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-sm text-sm font-semibold text-emerald-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-emerald-700 dark:text-emerald-300"
        href={source.url}
        rel="noreferrer"
        target="_blank"
      >
        <Icon size={16} className="shrink-0" aria-hidden="true" />
        {label}
        <span aria-hidden="true">↗</span>
      </a>
    </div>
  );
}
