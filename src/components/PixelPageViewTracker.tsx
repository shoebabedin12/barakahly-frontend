"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { trackPageView } from "@/lib/analytics";

/**
 * The Pixel base snippet fires PageView once, on the first hard load. Blade
 * reloaded the whole page on every click so that was enough there; here
 * client-side navigations need their own PageView.
 */
export function PixelPageViewTracker() {
  const pathname = usePathname();
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    trackPageView();
  }, [pathname]);

  return null;
}
