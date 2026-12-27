"use client";

import { useEffect, useState } from "react";

/** Time left until the flash deal end set in Admin -> Settings. Shows nothing without a future end time. */
export function DealCountdown({ endsAt }: { endsAt: string | null }) {
  const [now, setNow] = useState<number | null>(null);
  const end = endsAt ? new Date(endsAt).getTime() : NaN;

  useEffect(() => {
    if (Number.isNaN(end)) return;
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [end]);

  if (now === null || Number.isNaN(end) || end <= now) return null;

  const total = Math.floor((end - now) / 1000);
  const days = Math.floor(total / 86400);
  const clock = [Math.floor((total % 86400) / 3600), Math.floor((total % 3600) / 60), total % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");

  return (
    <p className="text-base text-white/85" role="timer">
      Ends in{" "}
      <span className="font-extrabold tabular-nums text-[#E9C46A]">
        {days > 0 && `${days} ${days === 1 ? "day" : "days"} `}
        {clock}
      </span>
    </p>
  );
}
