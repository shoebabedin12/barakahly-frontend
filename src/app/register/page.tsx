"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { FormMessage, Loading, primaryButton, textLink } from "@/components/account";
import { useAuth } from "@/components/AuthProvider";
import { AuthShell } from "@/components/AuthShell";
import { useCart } from "@/components/CartProvider";
import { CheckoutField } from "@/components/CheckoutField";
import { PasswordRequirements, passwordMeetsRequirements } from "@/components/PasswordRequirements";
import { ApiError } from "@/lib/api";
import { register } from "@/lib/authApi";
import { isBdMobile, localPhone } from "@/lib/phone";
import { safeRedirect } from "@/lib/redirect";

const FIELDS = ["name", "phone", "email", "password"] as const;
type FieldName = (typeof FIELDS)[number];
type FieldErrors = Partial<Record<FieldName, string>>;

const TAKEN: Partial<Record<FieldName, string>> = {
  phone: "This number has already been used here. Sign in, or contact us if you only ordered without an account.",
  email: "Another account uses this email.",
};

export default function RegisterPage() {
  return (
    <Suspense fallback={<Loading what="the form" />}>
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const router = useRouter();
  const redirectTo = safeRedirect(useSearchParams().get("redirect"));
  const { customer, refreshAuth } = useAuth();
  const { refreshCart } = useCart();

  const [values, setValues] = useState<Record<FieldName, string>>({ name: "", phone: "", email: "", password: "" });
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Runs right after registering, and for someone already signed in.
  useEffect(() => {
    if (customer) router.replace(redirectTo);
  }, [customer, redirectTo, router]);

  const bind = (field: FieldName) => ({
    id: `register-${field}`,
    value: values[field],
    error: errors[field],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setValues((prev) => ({ ...prev, [field]: e.target.value }));
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    },
  });

  function showErrors(next: FieldErrors) {
    setErrors(next);
    const first = FIELDS.find((field) => next[field]);
    if (first) document.getElementById(`register-${first}`)?.focus();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    const problems: FieldErrors = {};
    if (!values.name.trim()) problems.name = "Enter your name.";
    if (!isBdMobile(values.phone)) problems.phone = "Enter an 11-digit mobile number, like 01712345678.";
    if (!passwordMeetsRequirements(values.password, confirmation)) problems.password = "Choose a password that meets every point in the list.";
    if (Object.keys(problems).length) return showErrors(problems);

    setSubmitting(true);
    try {
      await register({
        name: values.name.trim(),
        phone: localPhone(values.phone),
        email: values.email.trim() || undefined,
        password: values.password,
        password_confirmation: confirmation,
      });
      await Promise.all([refreshAuth(), refreshCart()]);
    } catch (err) {
      const fields: FieldErrors = {};
      if (err instanceof ApiError) {
        for (const field of FIELDS) {
          const text = err.errors?.[field]?.[0];
          if (text) fields[field] = /already been taken/.test(text) ? (TAKEN[field] ?? text) : text;
        }
      }
      if (Object.keys(fields).length) showErrors(fields);
      else setFormError(err instanceof ApiError ? err.message : "Could not create your account. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const type = visible ? "text" : "password";

  return (
    <AuthShell title="Create an account" note="Follow your orders, keep a wishlist and check out faster.">
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <CheckoutField label="Full name" autoComplete="name" maxLength={255} {...bind("name")} />
        <CheckoutField label="Mobile number" type="tel" inputMode="tel" autoComplete="tel" maxLength={20} placeholder="01XXXXXXXXX" {...bind("phone")} />
        <CheckoutField label="Email (optional)" type="email" autoComplete="email" maxLength={255} {...bind("email")} />
        <CheckoutField label="Password" type={type} autoComplete="new-password" {...bind("password")} />
        <CheckoutField
          id="register-confirmation"
          label="Password again"
          type={type}
          autoComplete="new-password"
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
        />
        <PasswordRequirements password={values.password} confirmation={confirmation} />
        <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-dark">
          <input type="checkbox" className="h-5 w-5 accent-primary" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
          Show passwords
        </label>

        {formError && <FormMessage tone="danger">{formError}</FormMessage>}

        <button type="submit" disabled={submitting} className={`w-full ${primaryButton}`}>
          {submitting ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p className="mt-6 border-t border-black/10 pt-5 text-dark/70 dark:border-white/10">
        Already have an account?{" "}
        <Link href={redirectTo === "/account" ? "/login" : `/login?redirect=${encodeURIComponent(redirectTo)}`} className={textLink}>
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}
