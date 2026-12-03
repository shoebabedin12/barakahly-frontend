import Script from "next/script";
import type { Settings } from "@/lib/types";
import { PixelPageViewTracker } from "./PixelPageViewTracker";

/**
 * GTM + Facebook Pixel + Microsoft Clarity, each loaded only when its ID is
 * set in admin settings - the port of the Blade layout's head snippets.
 *
 * IDs are interpolated into inline JS, so each is checked against its
 * known format first (an admin typo or a tampered value must not become
 * script injection on every page).
 */

function clean(value: string | null | undefined, pattern: RegExp): string | null {
  const trimmed = value?.trim();
  return trimmed && pattern.test(trimmed) ? trimmed : null;
}

export function Analytics({ settings }: { settings: Settings | null }) {
  const gtmId = clean(settings?.gtm_id, /^GTM-[A-Z0-9]{4,12}$/i);
  const pixelId = clean(settings?.facebook_pixel_id, /^\d{5,20}$/);
  const clarityId = clean(settings?.clarity_project_id, /^[a-z0-9]{5,20}$/i);

  return (
    <>
      {gtmId && (
        <Script id="gtm" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer',${JSON.stringify(gtmId)});`}
        </Script>
      )}

      {pixelId && (
        <>
          <Script id="fb-pixel" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', ${JSON.stringify(pixelId)});
fbq('track', 'PageView');`}
          </Script>
          <PixelPageViewTracker />
        </>
      )}

      {clarityId && (
        <Script id="clarity" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){
c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
})(window, document, "clarity", "script", ${JSON.stringify(clarityId)});`}
        </Script>
      )}
    </>
  );
}

/** GTM's <noscript> fallback - belongs right after <body> opens. */
export function GtmNoScript({ settings }: { settings: Settings | null }) {
  const gtmId = clean(settings?.gtm_id, /^GTM-[A-Z0-9]{4,12}$/i);
  if (!gtmId) return null;

  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(gtmId)}`}
        height="0"
        width="0"
        style={{ display: "none", visibility: "hidden" }}
      />
    </noscript>
  );
}
