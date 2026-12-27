"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormMessage, PageTitle, Panel, outlineButton } from "@/components/account";
import { useAuth } from "@/components/AuthProvider";
import { useCart } from "@/components/CartProvider";
import { CheckoutField } from "@/components/CheckoutField";
import { ApiError, apiFetch } from "@/lib/api";
import { setToken } from "@/lib/auth";

/** Account deletion - also the public "delete your data" link given to the app stores. */
export default function DeleteAccountPage() {
  const router = useRouter();
  const { setCustomer } = useAuth();
  const { refreshCart } = useCart();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiFetch<{ message: string }>("/api/v1/auth/account", {
        method: "DELETE",
        body: JSON.stringify({ password }),
      });
      setToken(null);
      setCustomer(null);
      await refreshCart();
      router.replace("/login?account=deleted");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete your account. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageTitle>Delete account</PageTitle>
      <Panel>
        <form onSubmit={handleDelete} noValidate className="flex max-w-lg flex-col gap-5">
          <div className="text-dark/80">
            <p className="font-bold text-dark">This removes for good:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Your name, phone, email and address</li>
              <li>Your photo, cart, wishlist and reviews</li>
              <li>Your sign-in on every device, including the Barakahly app</li>
            </ul>
            <p className="mt-3">
              We keep past orders for delivery and accounting, but they are no longer linked to you. This can&apos;t be undone.
            </p>
          </div>

          <CheckoutField
            id="delete-password"
            label="Your password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <CheckoutField
            id="delete-confirm"
            label="Type DELETE to confirm"
            autoComplete="off"
            autoCapitalize="characters"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />

          {error && <FormMessage tone="danger">{error}</FormMessage>}

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={busy || confirm.trim().toUpperCase() !== "DELETE"}
              className="min-h-12 rounded-full bg-[#C81E1E] px-7 text-base font-bold text-white transition hover:opacity-90 disabled:opacity-50"
            >
              {busy ? "Deleting..." : "Delete my account"}
            </button>
            <Link href="/account/profile" className={outlineButton}>
              Keep my account
            </Link>
          </div>
        </form>
      </Panel>
    </>
  );
}
