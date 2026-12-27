/** The centred card around the sign-in and register forms. */
export function AuthShell({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-8 sm:py-16">
      <div className="rounded-3xl bg-white p-5 ring-1 ring-black/8 sm:p-9 dark:bg-elevated dark:ring-white/10">
        <h1 className="text-3xl font-extrabold tracking-tight text-dark">{title}</h1>
        <p className="mb-6 mt-2 text-dark/70">{note}</p>
        {children}
      </div>
    </div>
  );
}
