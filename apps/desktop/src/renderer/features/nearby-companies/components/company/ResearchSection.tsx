import { type ReactNode, useId } from 'react';

interface Props {
  title: string;
  testId: string;
  children: ReactNode;
}

/** One titled block of the company page (h2 under the page's h1). */
export function ResearchSection({ title, testId, children }: Props) {
  const id = useId();
  return (
    <section
      data-testid={testId}
      aria-labelledby={id}
      className="rounded-lg border border-[var(--border-clear)] bg-white/[0.03] px-4 py-3"
    >
      <h2 id={id} className="text-body-strong text-foreground/90">
        {title}
      </h2>
      <div className="mt-2 space-y-2 text-sm text-foreground/80">{children}</div>
    </section>
  );
}

/** A bulleted list of plain strings. */
export function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((item, i) => (
        <li key={`${i}-${item}`}>{item}</li>
      ))}
    </ul>
  );
}
