import type { ReactNode } from 'react';

/** Kepala halaman yang sama dengan arsc-home: pita penuh, judul besar, pengantar di bawahnya. */
export function PageHeader({ title, lead, children }: { title: string; lead?: string; children?: ReactNode }) {
  return (
    <header className="bg-atelier-grid border-b">
      <div className="container py-14 md:py-20">
        <h1 className="max-w-4xl text-4xl font-extrabold leading-[1.04] tracking-[-0.03em] md:text-6xl">{title}</h1>
        {lead && <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg">{lead}</p>}
        {children}
      </div>
    </header>
  );
}
