"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { AccountSidebar } from "@/components/AccountSidebar";
import { useAuth } from "@/components/AuthProvider";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { customer, loading } = useAuth();

  useEffect(() => {
    // Back to the page they asked for once they've signed in.
    if (!loading && !customer) router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
  }, [loading, customer, router, pathname]);

  if (loading || !customer) {
    return <p className="mx-auto max-w-6xl px-4 py-16 text-center text-dark/70">Loading your account...</p>;
  }

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-6 px-4 py-6 sm:py-10 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-10">
      <AccountSidebar />
      <div className="space-y-6">{children}</div>
    </div>
  );
}
