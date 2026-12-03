import Script from "next/script";
import type { Settings } from "@/lib/types";
import { PixelPageViews } from "./PixelPageViews";

/** Marketing tags configured in Admin → Settings: Google Tag Manager, Facebook Pixel, Microsoft Clarity. */
export function TrackingScripts({ settings }: { settings: Settings | null }) {
  const gtmId = settings?.gtm_id;
  const pixelId = settings?.facebook_pixel_id;
  const clarityId = settings?.clarity_project_id;
  const safe = (id: string) => /^[A-Za-z0-9_-]+$/.test(id);

  return (
    <>
      {gtmId && safe(gtmId) && (
        <Script id="gtm" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');`}
        </Script>
      )}

      {pixelId && safe(pixelId) && (
        <>
          <Script id="fb-pixel" strategy="afterInteractive">
            {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixelId}');fbq('track','PageView');(window.__fbqPending||[]).forEach(function(a){fbq.apply(null,a)});window.__fbqPending=[];`}
          </Script>
          <PixelPageViews />
        </>
      )}

      {clarityId && safe(clarityId) && (
        <Script id="clarity" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${clarityId}");`}
        </Script>
      )}
    </>
  );
}
