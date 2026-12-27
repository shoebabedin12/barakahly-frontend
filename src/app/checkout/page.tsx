"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useCart } from "@/components/CartProvider";
import { CheckoutField } from "@/components/CheckoutField";
import { ApiError } from "@/lib/api";
import { checkCheckoutPhone, initSslcommerzPayment, placeOrder } from "@/lib/checkout";
import { getAppliedCoupon, setAppliedCoupon } from "@/lib/coupon";
import { deliveryTime } from "@/lib/delivery";
import { isBdMobile } from "@/lib/phone";
import { getCheckoutOptions } from "@/lib/queries";
import { setPixelUser, trackInitiateCheckout } from "@/lib/tracking";
import type { CheckoutOptions } from "@/lib/types";

const PAYMENT_ERROR_MESSAGES: Record<string, string> = {
  failed: "Payment failed. Please try again.",
  cancelled: "Payment was cancelled.",
  invalid: "Invalid or expired payment session.",
};

type FieldName = "name" | "phone" | "address" | "zone" | "payment" | "transaction" | "date";
type FieldErrors = Partial<Record<FieldName, string>>;

/** API field -> form field, so server-side messages land next to the right input. */
const API_FIELDS: Record<string, FieldName> = {
  name: "name",
  phone: "phone",
  address: "address",
  shipping_zone_id: "zone",
  payment_method_id: "payment",
  transaction_id: "transaction",
  payment_date: "date",
};

/** Top to bottom, for scrolling to the first problem. */
const FIELD_ORDER: FieldName[] = ["name", "phone", "address", "zone", "payment", "transaction", "date"];

export default function CheckoutPage() {
  return (
    <Suspense fallback={<p className="mx-auto max-w-3xl px-4 py-16 text-center text-dark/70">Loading checkout...</p>}>
      <CheckoutForm />
    </Suspense>
  );
}

function CheckoutForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paymentError = PAYMENT_ERROR_MESSAGES[searchParams.get("payment") ?? ""];
  const { cart, loading: cartLoading, refreshCart } = useCart();
  const { customer, loading: authLoading } = useAuth();

  const [options, setOptions] = useState<CheckoutOptions | null>(null);
  const [optionsFailed, setOptionsFailed] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  // Not preselected: a wrong guess here would charge the wrong delivery fee.
  const [shippingZoneId, setShippingZoneId] = useState<number | null>(null);
  const [paymentMethodId, setPaymentMethodId] = useState<number | null>(null);
  const [transactionId, setTransactionId] = useState("");
  const [paymentDate, setPaymentDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [placed, setPlaced] = useState(false);
  // Set when the phone is on the shop's "no cash on delivery" list.
  const [codNotice, setCodNotice] = useState<string | null>(null);

  const cartReady = Boolean(cart) && !cartLoading;
  useEffect(() => {
    if (cartReady && cart) trackInitiateCheckout(cart);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the cart first loads
  }, [cartReady]);

  useEffect(() => {
    getCheckoutOptions()
      .then((data) => {
        // Cash on delivery first: it needs nothing else from the customer.
        const methods = [...data.payment_methods].sort((a, b) => Number(b.code === "cod") - Number(a.code === "cod"));
        setOptions({ ...data, payment_methods: methods });
        setPaymentMethodId(methods[0]?.id ?? null);
      })
      .catch(() => setOptionsFailed(true));
  }, []);

  useEffect(() => {
    if (!customer) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time prefill from the async-loaded customer, same pattern as AuthProvider's initial auth check
    setName((v) => v || customer.name || "");
    setPhone((v) => v || customer.phone || "");
    setAddress((v) => v || customer.address || "");
  }, [customer]);

  const coupon = getAppliedCoupon();
  const paymentMethods = (options?.payment_methods ?? []).filter((m) => !codNotice || m.code !== "cod");
  const paymentMethod = paymentMethods.find((m) => m.id === paymentMethodId);
  const zone = options?.shipping_zones.find((z) => z.id === shippingZoneId);
  const discount = coupon?.discount ?? 0;
  const total = Math.max(0, (cart?.subtotal ?? 0) - discount) + (zone ? Number(zone.charge) : 0);

  function clearError(field: FieldName) {
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  }

  function showErrors(next: FieldErrors) {
    setErrors(next);
    const first = FIELD_ORDER.find((field) => next[field]);
    if (!first) return;
    const el = document.getElementById(`checkout-${first}`);
    el?.scrollIntoView({ block: "center" });
    el?.focus({ preventScroll: true });
  }

  /** Applies the shop's phone blocklist. Returns false when the order can't go ahead as chosen. */
  async function checkPhone(): Promise<boolean> {
    try {
      const check = await checkCheckoutPhone(phone);
      if (!check.can_order) {
        showErrors({ phone: check.message ?? "We cannot take an order from this number." });
        return false;
      }
      const notice = check.cash_on_delivery ? null : check.message;
      setCodNotice(notice);
      if (notice && paymentMethod?.code === "cod") {
        // The notice explains why; the customer picks how to pay instead.
        setPaymentMethodId(null);
        document.getElementById("checkout-payment")?.scrollIntoView({ block: "center" });
        return false;
      }
    } catch {
      // The check is a convenience; placing the order enforces the same rules.
    }
    return true;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);

    const problems: FieldErrors = {};
    if (!name.trim()) problems.name = "Enter your name.";
    if (!isBdMobile(phone)) problems.phone = "Enter an 11-digit mobile number, like 01712345678.";
    if (!address.trim()) problems.address = "Enter your full delivery address.";
    if (!shippingZoneId) problems.zone = "Choose your delivery area.";
    if (!paymentMethod) problems.payment = "Choose how you want to pay.";
    if (paymentMethod?.requires_transaction_id) {
      if (!transactionId.trim()) problems.transaction = "Enter the transaction ID from your payment.";
      if (!paymentDate) problems.date = "Enter the date you paid.";
    }
    if (Object.keys(problems).length > 0) {
      showErrors(problems);
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      if (!(await checkPhone())) return;

      // Hashed by /api/meta-events for the Conversions API copy of Purchase.
      setPixelUser({ email: customer?.email, phone });
      const { order, paymentUrl } = await placeOrder({
        name: name.trim(),
        phone: phone.trim(),
        email: customer?.email ?? undefined,
        address: address.trim(),
        payment_method_id: paymentMethod!.id,
        shipping_zone_id: shippingZoneId!,
        coupon_code: coupon?.code,
        transaction_id: paymentMethod!.requires_transaction_id ? transactionId.trim() : undefined,
        payment_date: paymentMethod!.requires_transaction_id ? paymentDate : undefined,
      });

      setAppliedCoupon(null);
      setPlaced(true);

      if (paymentMethod!.code === "sslcommerz") {
        if (customer) await initSslcommerzPayment(order.id);
        else if (paymentUrl) window.location.assign(paymentUrl);
        return;
      }

      router.push(`/order-success/${order.id}`);
      await refreshCart();
    } catch (err) {
      const fields: FieldErrors = {};
      if (err instanceof ApiError) {
        for (const [key, messages] of Object.entries(err.errors ?? {})) {
          if (API_FIELDS[key]) fields[API_FIELDS[key]] = messages[0];
        }
      }
      if (Object.keys(fields).length > 0) showErrors(fields);
      else setFormError(err instanceof ApiError ? err.message : "Could not place the order. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (optionsFailed) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-dark/70">Checkout could not load. Check your connection and try again.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-4 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-background"
        >
          Try again
        </button>
      </div>
    );
  }

  if (cartLoading || !options || authLoading) {
    return <p className="mx-auto max-w-3xl px-4 py-16 text-center text-dark/70">Loading checkout...</p>;
  }

  if (!cart || cart.items.length === 0) {
    // Right after ordering the cart is empty while the confirmation page opens.
    if (placed) return <p className="mx-auto max-w-3xl px-4 py-16 text-center text-dark/70">Order placed. Opening your confirmation...</p>;
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-dark/70">Your cart is empty.</p>
        <Link href="/products" className="mt-4 inline-block rounded-full bg-primary px-6 py-3 text-sm font-semibold text-background">
          Continue shopping
        </Link>
      </div>
    );
  }

  const optionClass = (selected: boolean) =>
    `flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3 transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary ${
      selected ? "border-primary bg-primary/5" : "border-black/12 bg-white hover:border-black/30 dark:border-white/15 dark:bg-white/5"
    }`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h1 className="text-3xl font-extrabold tracking-tight text-dark sm:text-4xl">Checkout</h1>
        {!customer && (
          <p className="text-sm text-dark/70">
            No account needed. Have one?{" "}
            <Link href="/login?redirect=/checkout" className="font-semibold text-primary underline underline-offset-4">
              Sign in
            </Link>
          </p>
        )}
      </div>

      {paymentError && (
        <div role="alert" className="mb-6 rounded-xl bg-danger/15 p-4 text-sm font-medium text-danger">
          {paymentError}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start lg:gap-12">
        <div className="flex flex-col gap-9">
          <section aria-labelledby="delivery-heading">
            <h2 id="delivery-heading" className="text-xl font-bold text-dark">
              Where should we deliver?
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <CheckoutField
                id="checkout-name"
                label="Full name"
                autoComplete="name"
                maxLength={255}
                value={name}
                error={errors.name}
                onChange={(e) => {
                  setName(e.target.value);
                  clearError("name");
                }}
              />
              <CheckoutField
                id="checkout-phone"
                label="Mobile number"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                maxLength={20}
                placeholder="01XXXXXXXXX"
                value={phone}
                error={errors.phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setCodNotice(null);
                  clearError("phone");
                }}
              />
              <CheckoutField
                multiline
                id="checkout-address"
                label="Full address"
                rows={3}
                autoComplete="street-address"
                placeholder="House, road, area, thana, district"
                value={address}
                error={errors.address}
                className="sm:col-span-2"
                onChange={(e) => {
                  setAddress(e.target.value);
                  clearError("address");
                }}
              />
            </div>
          </section>

          <fieldset id="checkout-zone" tabIndex={-1} className="focus:outline-none">
            <legend className="text-xl font-bold text-dark">Delivery area</legend>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {options.shipping_zones.map((item) => (
                <label key={item.id} className={optionClass(shippingZoneId === item.id)}>
                  <input
                    type="radio"
                    name="shipping_zone"
                    className="h-5 w-5 shrink-0 accent-primary focus:outline-none"
                    checked={shippingZoneId === item.id}
                    onChange={() => {
                      setShippingZoneId(item.id);
                      clearError("zone");
                    }}
                  />
                  <span className="flex-1">
                    <span className="block font-semibold text-dark">{item.name}</span>
                    <span className="block text-sm text-dark/70">{deliveryTime(item.name)}</span>
                  </span>
                  <span className="font-bold text-dark">{Number(item.charge).toFixed(0)} &#2547;</span>
                </label>
              ))}
            </div>
            {errors.zone && <p className="mt-2 text-sm font-medium text-danger">{errors.zone}</p>}
          </fieldset>

          <fieldset id="checkout-payment" tabIndex={-1} className="focus:outline-none">
            <legend className="text-xl font-bold text-dark">Payment</legend>
            {codNotice && (
              <p role="alert" className="mt-4 rounded-xl bg-secondary/20 p-4 text-sm font-medium text-dark">
                {codNotice}
              </p>
            )}
            <div className="mt-4 flex flex-col gap-3">
              {paymentMethods.map((method) => (
                <label key={method.id} className={optionClass(paymentMethodId === method.id)}>
                  <input
                    type="radio"
                    name="payment_method"
                    className="h-5 w-5 shrink-0 accent-primary focus:outline-none"
                    checked={paymentMethodId === method.id}
                    onChange={() => {
                      setPaymentMethodId(method.id);
                      clearError("payment");
                    }}
                  />
                  <span>
                    <span className="block font-semibold text-dark">{method.name}</span>
                    {method.instructions && (method.code === "cod" || paymentMethodId === method.id) && (
                      <span className="block text-sm text-dark/70">{method.instructions}</span>
                    )}
                  </span>
                </label>
              ))}
            </div>
            {errors.payment && <p className="mt-2 text-sm font-medium text-danger">{errors.payment}</p>}

            {paymentMethod?.requires_transaction_id && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <CheckoutField
                  id="checkout-transaction"
                  label="Transaction ID"
                  autoComplete="off"
                  maxLength={100}
                  value={transactionId}
                  error={errors.transaction}
                  onChange={(e) => {
                    setTransactionId(e.target.value);
                    clearError("transaction");
                  }}
                />
                <CheckoutField
                  id="checkout-date"
                  label="Payment date"
                  type="date"
                  max={new Date().toISOString().slice(0, 10)}
                  value={paymentDate}
                  error={errors.date}
                  onChange={(e) => {
                    setPaymentDate(e.target.value);
                    clearError("date");
                  }}
                />
              </div>
            )}
          </fieldset>
        </div>

        <section
          aria-labelledby="summary-heading"
          className="rounded-3xl bg-white p-5 ring-1 ring-black/8 sm:p-6 lg:sticky lg:top-[calc(var(--header-h,9.5rem)+1rem)] dark:bg-elevated dark:ring-white/10"
        >
          <h2 id="summary-heading" className="text-xl font-bold text-dark">
            Your order
          </h2>
          <ul className="mt-4 flex max-h-72 flex-col gap-4 overflow-y-auto">
            {cart.items.map((item) => (
              <li key={item.id} className="flex gap-3">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-black/5 dark:bg-white/5">
                  {item.image && <Image src={item.image} alt="" fill sizes="64px" className="object-cover" />}
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="line-clamp-2 font-medium text-dark">{item.name}</p>
                  <p className="mt-0.5 text-dark/70">
                    {[item.variant_color, item.variant_size, `Qty ${item.quantity}`].filter(Boolean).join(", ")}
                  </p>
                </div>
                <p className="shrink-0 text-sm font-bold text-dark">{item.subtotal.toFixed(0)} &#2547;</p>
              </li>
            ))}
          </ul>

          <dl className="mt-5 space-y-2 border-t border-black/10 pt-4 text-sm text-dark dark:border-white/10">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{cart.subtotal.toFixed(0)} &#2547;</dd>
            </div>
            {discount > 0 && (
              <div className="flex justify-between font-medium text-success">
                <dt>Discount</dt>
                <dd>-{discount.toFixed(0)} &#2547;</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt>Delivery</dt>
              <dd>{zone ? <>{Number(zone.charge).toFixed(0)} &#2547;</> : "Choose your area"}</dd>
            </div>
            <div className="flex items-baseline justify-between pt-2 text-base font-bold">
              <dt>Total</dt>
              <dd className="text-2xl font-extrabold text-primary">{total.toFixed(0)} &#2547;</dd>
            </div>
          </dl>

          {formError && (
            <p role="alert" className="mt-4 rounded-xl bg-danger/10 p-3 text-sm font-medium text-danger">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-5 min-h-14 w-full rounded-full bg-primary px-6 text-lg font-bold text-background transition hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? "Placing order..." : "Place order"}
          </button>
          {paymentMethod?.code === "cod" && (
            <p className="mt-3 text-center text-sm text-dark/70">You pay when the parcel reaches you.</p>
          )}
        </section>
      </form>
    </div>
  );
}
