import type { ReactNode } from 'react'

/** A tab's page: its title, and room for the status bar. */
export function Page({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 pt-[calc(var(--inset-top)+2rem)] pb-10">
      <h1 className="text-4xl font-black">{title}</h1>
      {lead && <p className="mt-2 max-w-2xl text-soft">{lead}</p>}
      <div className="mt-7">{children}</div>
    </div>
  )
}
