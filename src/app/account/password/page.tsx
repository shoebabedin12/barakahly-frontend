"use client";

import { useEffect, useState } from "react";
import { FormMessage, LoadFailed, Loading, PageTitle, Panel, orderDate, outlineButton, primaryButton } from "@/components/account";
import { CheckoutField } from "@/components/CheckoutField";
import { IconFingerprint } from "@/components/icons";
import { PasswordRequirements, passwordMeetsRequirements } from "@/components/PasswordRequirements";
import { ApiError } from "@/lib/api";
import { updatePassword } from "@/lib/authApi";
import { deletePasskey, listPasskeys, registerPasskey, type Passkey } from "@/lib/passkeyApi";
import { PasskeyError, isPasskeySupported } from "@/lib/webauthn";

export default function AccountPasswordPage() {
  const [passkeySupported, setPasskeySupported] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time browser feature check on mount, same pattern as AuthProvider's initial auth check
    setPasskeySupported(isPasskeySupported());
  }, []);

  return (
    <>
      <PageTitle>Password</PageTitle>
      <Panel title="Change your password">
        <PasswordForm />
      </Panel>
      {passkeySupported && (
        <Panel title="Fingerprint or face sign-in">
          <Passkeys />
        </Panel>
      )}
    </>
  );
}

function PasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [currentError, setCurrentError] = useState<string>();
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  const type = visible ? "text" : "password";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    setMessage(null);
    if (!current) {
      setCurrentError("Enter your current password.");
      return;
    }
    if (!passwordMeetsRequirements(next, confirmation)) {
      setMessage({ tone: "danger", text: "The new password does not meet every point in the list yet." });
      return;
    }
    setSaving(true);
    try {
      await updatePassword({ current_password: current, password: next, password_confirmation: confirmation });
      setCurrent("");
      setNext("");
      setConfirmation("");
      setMessage({ tone: "success", text: "Your password is changed." });
    } catch (err) {
      const wrong = err instanceof ApiError ? err.errors?.current_password?.[0] : undefined;
      if (wrong) setCurrentError(wrong);
      else setMessage({ tone: "danger", text: err instanceof ApiError ? err.message : "Could not change your password. Check your connection and try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex max-w-md flex-col gap-4">
      <CheckoutField
        id="current-password"
        label="Current password"
        type={type}
        autoComplete="current-password"
        value={current}
        error={currentError}
        onChange={(e) => {
          setCurrent(e.target.value);
          setCurrentError(undefined);
        }}
      />
      <CheckoutField id="new-password" label="New password" type={type} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
      <CheckoutField
        id="confirm-password"
        label="New password again"
        type={type}
        autoComplete="new-password"
        value={confirmation}
        onChange={(e) => setConfirmation(e.target.value)}
      />
      <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-dark">
        <input type="checkbox" className="h-5 w-5 accent-primary" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
        Show passwords
      </label>
      {next.length > 0 && <PasswordRequirements password={next} confirmation={confirmation} />}
      {message && <FormMessage tone={message.tone}>{message.text}</FormMessage>}
      <button type="submit" disabled={saving} className={`w-full sm:w-fit ${primaryButton}`}>
        {saving ? "Saving..." : "Change password"}
      </button>
    </form>
  );
}

function Passkeys() {
  const [passkeys, setPasskeys] = useState<Passkey[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("My phone");
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listPasskeys()
      .then(setPasskeys)
      .catch(() => setFailed(true));
  }, [attempt]);

  async function run(task: () => Promise<void>, fallback: string) {
    setBusy(true);
    setError(null);
    try {
      await task();
    } catch (err) {
      setError(err instanceof PasskeyError || err instanceof ApiError ? err.message : fallback);
    } finally {
      setBusy(false);
    }
  }

  const add = () =>
    run(async () => {
      const passkey = await registerPasskey(name.trim() || "My device");
      setPasskeys((prev) => [passkey, ...(prev ?? [])]);
      setAdding(false);
    }, "Could not set this up. Try again.");

  const remove = (id: number) =>
    run(async () => {
      await deletePasskey(id);
      setPasskeys((prev) => (prev ?? []).filter((p) => p.id !== id));
      setRemovingId(null);
    }, "Could not remove this device. Try again.");

  if (failed) {
    return (
      <LoadFailed
        what="your devices"
        onRetry={() => {
          setFailed(false);
          setAttempt((n) => n + 1);
        }}
      />
    );
  }
  if (!passkeys) return <Loading what="your devices" />;

  return (
    <div className="space-y-5">
      <p className="text-dark/70">Sign in with your fingerprint, face or screen lock instead of typing a password.</p>

      {passkeys.length > 0 && (
        <ul className="divide-y divide-black/10 dark:divide-white/10">
          {passkeys.map((passkey) => (
            <li key={passkey.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <IconFingerprint className="h-6 w-6 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-dark">{passkey.name}</p>
                <p className="text-sm text-dark/70">
                  {passkey.last_used_at
                    ? `Last used ${orderDate(passkey.last_used_at)}`
                    : passkey.created_at
                      ? `Added ${orderDate(passkey.created_at)}`
                      : "Not used yet"}
                </p>
              </div>
              {removingId === passkey.id ? (
                <div className="flex gap-4">
                  <button type="button" disabled={busy} onClick={() => remove(passkey.id)} className="min-h-11 font-semibold text-danger underline underline-offset-4 disabled:opacity-60">
                    Yes, remove
                  </button>
                  <button type="button" disabled={busy} onClick={() => setRemovingId(null)} className="min-h-11 font-semibold text-dark/70 underline underline-offset-4">
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setRemovingId(passkey.id)}
                  aria-label={`Remove ${passkey.name}`}
                  className="min-h-11 font-semibold text-dark/70 underline underline-offset-4 hover:text-danger disabled:opacity-60"
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {error && <FormMessage tone="danger">{error}</FormMessage>}

      {adding ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
          className="flex max-w-md flex-col gap-3"
        >
          <CheckoutField id="passkey-name" label="Name this device" maxLength={255} autoFocus value={name} onChange={(e) => setName(e.target.value)} />
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={busy} className={primaryButton}>
              {busy ? "Waiting for your device..." : "Continue"}
            </button>
            <button type="button" disabled={busy} onClick={() => setAdding(false)} className={outlineButton}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button type="button" disabled={busy} onClick={() => setAdding(true)} className={`w-full sm:w-auto ${outlineButton}`}>
          <IconFingerprint className="h-5 w-5" />
          Add this device
        </button>
      )}
    </div>
  );
}
