import Link from "next/link";
import type { Order } from "@/lib/types";

/** Shared pieces of the account pages. */

export const primaryButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-7 text-base font-bold text-background transition hover:opacity-90 disabled:opacity-60";

export const outlineButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-black/20 px-6 text-base font-semibold text-dark transition hover:border-primary hover:text-primary disabled:opacity-60 dark:border-white/20";

export const textLink = "font-semibold text-primary underline underline-offset-4";

export const taka = (amount: number) => `${amount.toFixed(0)} ৳`;

export const orderDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function PageTitle({ children, note }: { children: React.ReactNode; note?: React.ReactNode }) {
  return (
    <div>
      <h1 className="text-2xl font-extrabold tracking-tight text-dark sm:text-3xl">{children}</h1>
      {note && <p className="mt-1.5 text-dark/70">{note}</p>}
    </div>
  );
}

export function Panel({ title, action, children }: { title?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-white p-5 ring-1 ring-black/8 sm:p-7 dark:bg-elevated dark:ring-white/10">
      {title && (
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-xl font-bold text-dark">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

const STATUS: Record<string, { label: string; className: string }> = {
  pending: { label: "Order placed", className: "bg-secondary/20 text-dark" },
  processing: { label: "Being packed", className: "bg-secondary/20 text-dark" },
  shipped: { label: "On the way", className: "bg-primary/12 text-primary" },
  delivered: { label: "Delivered", className: "bg-primary text-background" },
  cancelled: { label: "Cancelled", className: "bg-danger/12 text-danger" },
};

export function OrderStatus({ status }: { status: string }) {
  const { label, className } = STATUS[status] ?? { label: status, className: "bg-black/5 text-dark" };
  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${className}`}>{label}</span>;
}

/** What the payment status means for the customer. */
export function paymentNote(order: Pick<Order, "payment_status" | "payment_method" | "order_status">): string {
  if (order.payment_status === "paid") return "Paid";
  if (order.payment_status === "refunded") return "Refunded";
  if (order.payment_status === "failed") return "Payment failed";
  if (order.order_status === "cancelled") return "Not paid";
  return /cash/i.test(order.payment_method) ? "Pay when it arrives" : "Waiting for us to confirm your payment";
}

export function OrderRows({ orders }: { orders: Order[] }) {
  return (
    <ul className="divide-y divide-black/10 dark:divide-white/10">
      {orders.map((order) => (
        <li key={order.id}>
          <Link
            href={`/account/orders/${order.id}`}
            className="group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 py-4 sm:grid-cols-[1fr_auto_8.5rem]"
          >
            <span className="min-w-0">
              <span className="block font-bold text-dark group-hover:text-primary group-hover:underline">{order.order_number}</span>
              <span className="block text-sm text-dark/70">{orderDate(order.created_at)}</span>
            </span>
            <span className="text-right">
              <span className="block font-bold text-dark">{taka(order.total_amount)}</span>
              <span className="hidden text-sm text-dark/70 sm:block">{order.payment_method}</span>
            </span>
            <span className="col-span-2 sm:col-span-1 sm:text-right">
              <OrderStatus status={order.order_status} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Loading({ what }: { what: string }) {
  return (
    <p role="status" className="py-10 text-center text-dark/70">
      Loading {what}...
    </p>
  );
}

export function LoadFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div role="alert" className="py-10 text-center">
      <p className="text-dark/70">We could not load {what}. Check your connection and try again.</p>
      <button type="button" onClick={onRetry} className={`mt-4 ${outlineButton}`}>
        Try again
      </button>
    </div>
  );
}

export function Empty({ title, text, href, action }: { title: string; text: string; href: string; action: string }) {
  return (
    <div className="py-10 text-center">
      <p className="text-lg font-bold text-dark">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-dark/70">{text}</p>
      <Link href={href} className={`mt-5 ${primaryButton}`}>
        {action}
      </Link>
    </div>
  );
}

export function FormMessage({ tone, children }: { tone: "success" | "danger"; children: React.ReactNode }) {
  return (
    <p
      role={tone === "danger" ? "alert" : "status"}
      className={`rounded-xl p-3 text-sm font-medium ${tone === "danger" ? "bg-danger/10 text-danger" : "bg-primary/10 text-primary"}`}
    >
      {children}
    </p>
  );
}
