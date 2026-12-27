const STEPS = [
  { status: "pending", label: "Order placed" },
  { status: "processing", label: "Being packed" },
  { status: "shipped", label: "On the way" },
  { status: "delivered", label: "Delivered" },
];

/** The four steps of a delivery, filled up to where this order is. */
export function OrderProgress({ status }: { status: string }) {
  const current = STEPS.findIndex((step) => step.status === status);
  if (current < 0) return null;

  return (
    <ol className="grid grid-cols-4" aria-label="Delivery progress">
      {STEPS.map((step, index) => {
        const done = index <= current;
        return (
          <li key={step.status} aria-current={index === current ? "step" : undefined} className="relative flex flex-col items-center text-center">
            {index > 0 && (
              <span
                aria-hidden
                className={`absolute right-1/2 top-4 h-1 w-full -translate-y-1/2 ${done ? "bg-primary" : "bg-black/10 dark:bg-white/15"}`}
              />
            )}
            <span
              className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                done ? "bg-primary text-background" : "bg-[#E9E7E1] text-dark/70 dark:bg-[#3A3833]"
              }`}
            >
              {done ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} className="h-4 w-4" aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="m5 13 4 4L19 7" />
                </svg>
              ) : (
                index + 1
              )}
            </span>
            <span className={`mt-2 text-xs leading-tight sm:text-sm ${index === current ? "font-bold text-dark" : done ? "font-medium text-dark" : "text-dark/70"}`}>
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
