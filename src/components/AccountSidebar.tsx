"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthProvider";
import { useCart } from "./CartProvider";
import { logout } from "@/lib/authApi";
import { IconHeart, IconLock, IconLogout, IconShoppingBag, IconSquares, IconUser } from "./icons";

const NAV_ITEMS = [
  { href: "/account", label: "Overview", icon: IconSquares },
  { href: "/account/orders", label: "Orders", icon: IconShoppingBag },
  { href: "/account/wishlist", label: "Wishlist", icon: IconHeart },
  { href: "/account/profile", label: "Profile", icon: IconUser },
  { href: "/account/password", label: "Password", icon: IconLock },
];

/** The customer's photo, or the first letter of their name on the brand gradient. */
export function AccountAvatar({ name, src, className = "" }: { name: string; src?: string | null; className?: string }) {
  // Falls back to the initial if the photo can't be loaded.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (src && failedSrc !== src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- small user upload, no need for the image optimizer
      <img
        src={src}
        alt=""
        onError={() => setFailedSrc(src)}
        className={`shrink-0 rounded-full object-cover ${className}`}
      />
    );
  }
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-secondary to-primary font-bold text-white ${className}`}
    >
      {name.trim().charAt(0).toUpperCase()}
    </div>
  );
}

export function AccountSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { customer, setCustomer } = useAuth();
  const { refreshCart } = useCart();
  const [signingOut, setSigningOut] = useState(false);
  const nav = useRef<HTMLElement>(null);

  // On phones the row is wider than the screen: bring the current tab into view.
  useEffect(() => {
    const row = nav.current;
    const active = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && active) row.scrollTo({ left: active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2 });
  }, [pathname]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await logout();
    } catch {
      // token may already be invalid server-side - clear local state regardless
    } finally {
      setCustomer(null);
      await refreshCart();
      router.push("/");
    }
  }

  const signOutLabel = signingOut ? "Signing out..." : "Sign out";

  return (
    <aside className="min-w-0 sticky-below-header">
      {customer && (
        <div className="flex items-center gap-3.5 lg:px-4">
          <AccountAvatar name={customer.name} src={customer.avatar} className="h-12 w-12 text-lg" />
          <p className="min-w-0 flex-1 text-lg font-bold leading-snug break-words text-dark">{customer.name}</p>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="min-h-11 shrink-0 text-sm font-semibold text-dark/70 underline underline-offset-4 hover:text-danger disabled:opacity-60 lg:hidden"
          >
            {signOutLabel}
          </button>
        </div>
      )}

      {/* A row to swipe on phones, a list beside the page on large screens. */}
      <nav
        ref={nav}
        aria-label="Account"
        className="hide-scrollbar relative -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:mt-5 lg:flex-col lg:gap-1 lg:px-0"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = item.href === "/account" ? pathname === "/account" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center gap-2.5 rounded-full px-4 text-[15px] font-semibold transition lg:min-h-12 lg:gap-3 ${
                isActive
                  ? "bg-primary text-background"
                  : "bg-white text-dark ring-1 ring-inset ring-black/10 hover:text-primary lg:bg-transparent lg:ring-0 lg:hover:bg-primary/8 dark:bg-white/5 dark:ring-white/10 dark:lg:bg-transparent"
              }`}
            >
              <item.icon className="h-5 w-5 shrink-0" />
              {item.label}
            </Link>
          );
        })}

        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="hidden min-h-12 items-center gap-3 rounded-full px-4 text-left text-[15px] font-semibold text-dark/70 transition hover:text-danger disabled:opacity-60 lg:flex"
        >
          <IconLogout className="h-5 w-5 shrink-0" />
          {signOutLabel}
        </button>
      </nav>
    </aside>
  );
}
