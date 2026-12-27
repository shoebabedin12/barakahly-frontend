"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { FormMessage, Loading, outlineButton, primaryButton, textLink } from "@/components/account";
import { useAuth } from "@/components/AuthProvider";
import { AuthShell } from "@/components/AuthShell";
import { useCart } from "@/components/CartProvider";
import { CheckoutField } from "@/components/CheckoutField";
import { IconFingerprint } from "@/components/icons";
import { ApiError } from "@/lib/api";
import { login } from "@/lib/authApi";
import { loginWithPasskey } from "@/lib/passkeyApi";
import { localPhone } from "@/lib/phone";
import { safeRedirect } from "@/lib/redirect";
import { PasskeyError, isPasskeySupported } from "@/lib/webauthn";

export default function LoginPage() {
  return (
    <Suspense fallback={<Loading what="sign-in" />}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTo = safeRedirect(searchParams.get("redirect"));
  const { customer, refreshAuth } = useAuth();
  const { refreshCart } = useCart();

  const [loginField, setLoginField] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState<"password" | "passkey" | null>(null);
  const [errors, setErrors] = useState<{ login?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [passkeySupported, setPasskeySupported] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time browser feature check on mount, same pattern as AuthProvider's initial auth check
    setPasskeySupported(isPasskeySupported());
  }, []);

  // Runs right after signing in, and for someone who already was.
  useEffect(() => {
    if (customer) router.replace(redirectTo);
  }, [customer, redirectTo, router]);

  async function signIn(how: "password" | "passkey", task: () => Promise<unknown>) {
    setBusy(how);
    setError(null);
    try {
      await task();
      await Promise.all([refreshAuth(), refreshCart()]);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 422
          ? "That phone or email and password do not match. Check both and try again."
          : err instanceof PasskeyError || err instanceof ApiError
            ? err.message
            : "Could not sign in. Check your connection and try again."
      );
    } finally {
      setBusy(null);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const problems = {
      login: loginField.trim() ? undefined : "Enter your mobile number or email.",
      password: password ? undefined : "Enter your password.",
    };
    setErrors(problems);
    if (problems.login || problems.password) return;
    void signIn("password", () => login(localPhone(loginField), password));
  }

  const registerHref = redirectTo === "/account" ? "/register" : `/register?redirect=${encodeURIComponent(redirectTo)}`;

  return (
    <AuthShell title="Sign in" note="Follow your orders, keep a wishlist and check out faster.">
      {searchParams.get("account") === "deleted" && (
        <div className="mb-5">
          <FormMessage tone="success">Your account is deleted.</FormMessage>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <CheckoutField
          id="login"
          label="Mobile number or email"
          autoComplete="username"
          autoCapitalize="none"
          value={loginField}
          error={errors.login}
          onChange={(e) => {
            setLoginField(e.target.value);
            setErrors((prev) => ({ ...prev, login: undefined }));
          }}
        />
        <CheckoutField
          id="password"
          label="Password"
          type={visible ? "text" : "password"}
          autoComplete="current-password"
          value={password}
          error={errors.password}
          onChange={(e) => {
            setPassword(e.target.value);
            setErrors((prev) => ({ ...prev, password: undefined }));
          }}
        />
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-dark">
            <input type="checkbox" className="h-5 w-5 accent-primary" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
            Show password
          </label>
          <Link href="/contact" className={textLink}>
            Forgot it? Contact us
          </Link>
        </div>

        {error && <FormMessage tone="danger">{error}</FormMessage>}

        <button type="submit" disabled={busy !== null} className={`w-full ${primaryButton}`}>
          {busy === "password" ? "Signing in..." : "Sign in"}
        </button>
        {passkeySupported && (
          <button type="button" onClick={() => signIn("passkey", loginWithPasskey)} disabled={busy !== null} className={`w-full ${outlineButton}`}>
            <IconFingerprint className="h-5 w-5" />
            {busy === "passkey" ? "Waiting for your device..." : "Use fingerprint or face"}
          </button>
        )}
      </form>

      <div className="mt-6 space-y-2 border-t border-black/10 pt-5 text-dark/70 dark:border-white/10">
        <p>
          New here?{" "}
          <Link href={registerHref} className={textLink}>
            Create an account
          </Link>
        </p>
        <p>
          Ordered without an account?{" "}
          <Link href="/track-order" className={textLink}>
            Track your order
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
