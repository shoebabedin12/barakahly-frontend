"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { FormMessage, PageTitle, Panel, outlineButton, primaryButton } from "@/components/account";
import { AccountAvatar } from "@/components/AccountSidebar";
import { useAuth } from "@/components/AuthProvider";
import { CheckoutField } from "@/components/CheckoutField";
import { ApiError } from "@/lib/api";
import { AVATAR_MAX_BYTES, AVATAR_TYPES, removeAvatar, updateProfile, uploadAvatar } from "@/lib/authApi";
import { isBdMobile, localPhone } from "@/lib/phone";
import type { Customer } from "@/lib/types";

const FIELDS = ["name", "phone", "email", "address", "city"] as const;
type FieldName = (typeof FIELDS)[number];
type Values = Record<FieldName, string>;

const valuesOf = (customer: Customer): Values => ({
  name: customer.name,
  phone: customer.phone,
  email: customer.email ?? "",
  address: customer.address ?? "",
  city: customer.city ?? "",
});

export default function AccountProfilePage() {
  const { customer } = useAuth();
  if (!customer) return null;

  return (
    <>
      <PageTitle note="Checkout fills these in for you.">Profile</PageTitle>
      <Panel title="Photo">
        <PhotoForm customer={customer} />
      </Panel>
      <Panel title="Your details">
        <DetailsForm customer={customer} />
      </Panel>
      <p className="px-1 text-sm text-dark/70">
        Want to leave?{" "}
        <Link href="/account/delete" className="font-semibold text-danger underline underline-offset-4">
          Delete your account
        </Link>
      </p>
    </>
  );
}

function PhotoForm({ customer }: { customer: Customer }) {
  const { setCustomer } = useAuth();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(task: () => Promise<Customer>, fallback: string) {
    setBusy(true);
    setError(null);
    try {
      setCustomer(await task());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : fallback);
    } finally {
      setBusy(false);
    }
  }

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!AVATAR_TYPES.includes(file.type)) setError("Choose a JPG, PNG or WEBP image.");
    else if (file.size > AVATAR_MAX_BYTES) setError("Choose a photo of 2 MB or less.");
    else void run(() => uploadAvatar(file), "Could not upload your photo. Try again.");
  }

  return (
    <div className="flex flex-wrap items-center gap-5">
      <AccountAvatar name={customer.name} src={customer.avatar} className={`h-24 w-24 text-4xl ${busy ? "opacity-50" : ""}`} />
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className={outlineButton}>
          {busy ? "Saving..." : customer.avatar ? "Change photo" : "Add a photo"}
        </button>
        {customer.avatar && (
          <button
            type="button"
            onClick={() => run(removeAvatar, "Could not remove your photo. Try again.")}
            disabled={busy}
            className="min-h-11 px-2 font-semibold text-dark/70 underline underline-offset-4 hover:text-danger disabled:opacity-60"
          >
            Remove
          </button>
        )}
      </div>
      <input ref={input} type="file" accept={AVATAR_TYPES.join(",")} aria-label="Photo file" className="hidden" onChange={handleFile} />
      {error && (
        <div className="basis-full">
          <FormMessage tone="danger">{error}</FormMessage>
        </div>
      )}
    </div>
  );
}

function DetailsForm({ customer }: { customer: Customer }) {
  const { setCustomer } = useAuth();
  const saved = valuesOf(customer);
  const [values, setValues] = useState<Values>(saved);
  const [errors, setErrors] = useState<Partial<Values>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const changed = FIELDS.some((field) => values[field] !== saved[field]);

  const bind = (field: FieldName) => ({
    id: `profile-${field}`,
    value: values[field],
    error: errors[field],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setValues((prev) => ({ ...prev, [field]: e.target.value }));
      setErrors((prev) => ({ ...prev, [field]: undefined }));
      setMessage(null);
    },
  });

  function showErrors(next: Partial<Values>) {
    setErrors(next);
    const first = FIELDS.find((field) => next[field]);
    if (first) document.getElementById(`profile-${first}`)?.focus();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const problems: Partial<Values> = {};
    if (!values.name.trim()) problems.name = "Enter your name.";
    if (!isBdMobile(values.phone)) problems.phone = "Enter an 11-digit mobile number, like 01712345678.";
    if (Object.keys(problems).length) return showErrors(problems);

    setSaving(true);
    setErrors({});
    setMessage(null);
    try {
      const updated = await updateProfile({
        name: values.name.trim(),
        phone: localPhone(values.phone),
        email: values.email.trim(),
        address: values.address.trim(),
        city: values.city.trim(),
      });
      setCustomer(updated);
      setValues(valuesOf(updated));
      setMessage({ tone: "success", text: "Saved." });
    } catch (err) {
      const fields: Partial<Values> = {};
      if (err instanceof ApiError) {
        for (const field of FIELDS) {
          const text = err.errors?.[field]?.[0];
          if (text) fields[field] = /already been taken/.test(text) ? `Another account uses this ${field === "phone" ? "number" : field}.` : text;
        }
      }
      if (Object.keys(fields).length) showErrors(fields);
      else setMessage({ tone: "danger", text: err instanceof ApiError ? err.message : "Could not save. Check your connection and try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      <CheckoutField label="Full name" autoComplete="name" maxLength={255} {...bind("name")} />
      <CheckoutField label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} {...bind("phone")} />
      <CheckoutField label="Email (optional)" type="email" autoComplete="email" maxLength={255} className="sm:col-span-2" {...bind("email")} />
      <CheckoutField
        multiline
        label="Delivery address"
        rows={3}
        autoComplete="street-address"
        placeholder="House, road, area, thana, district"
        className="sm:col-span-2"
        {...bind("address")}
      />
      <CheckoutField label="City (optional)" autoComplete="address-level2" maxLength={255} {...bind("city")} />
      <div className="space-y-3 sm:col-span-2">
        {message && <FormMessage tone={message.tone}>{message.text}</FormMessage>}
        <button type="submit" disabled={saving || !changed} className={`w-full sm:w-auto ${primaryButton}`}>
          {saving ? "Saving..." : "Save changes"}
        </button>
      </div>
    </form>
  );
}
