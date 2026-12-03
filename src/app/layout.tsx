import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { CartDrawer } from "@/components/CartDrawer";
import { CartProvider } from "@/components/CartProvider";
import { ThemeProvider, THEME_INIT_SCRIPT } from "@/components/ThemeProvider";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { QuickViewDrawer } from "@/components/QuickViewDrawer";
import { QuickViewProvider } from "@/components/QuickViewProvider";
import { Analytics, GtmNoScript } from "@/components/Analytics";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { getCategories, getSettings } from "@/lib/queries";
import { jsonLd, SITE_URL } from "@/lib/seo";
import type { Settings } from "@/lib/types";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const base: Metadata = { metadataBase: new URL(SITE_URL) };

  try {
    const settings = await getSettings();
    const siteName = settings.site_name || "Barakahly";
    const title = settings.meta_title || siteName;
    const description = settings.meta_description ?? undefined;

    // Default share tags (Blade layout's fallback og_meta block); product
    // and blog pages override these with their own.
    return {
      ...base,
      title,
      description,
      icons: settings.site_favicon ? { icon: settings.site_favicon } : undefined,
      openGraph: {
        type: "website",
        siteName,
        title,
        description,
        images: settings.site_logo ? [settings.site_logo] : undefined,
      },
      twitter: { card: "summary_large_image" },
    };
  } catch {
    return { ...base, title: "Barakahly" };
  }
}

function organizationSchema(settings: Settings | null) {
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org/",
    "@type": "Organization",
    name: settings?.site_name || "Barakahly",
    url: SITE_URL,
  };

  if (settings?.site_logo) schema.logo = settings.site_logo;

  const sameAs = [settings?.facebook, settings?.instagram, settings?.youtube].filter(Boolean);
  if (sameAs.length) schema.sameAs = sameAs;

  if (settings?.contact_phone || settings?.contact_email) {
    schema.contactPoint = {
      "@type": "ContactPoint",
      contactType: "customer service",
      ...(settings.contact_phone ? { telephone: settings.contact_phone } : {}),
      ...(settings.contact_email ? { email: settings.contact_email } : {}),
    };
  }

  return schema;
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [settings, categories] = await Promise.all([
    getSettings().catch(() => null),
    getCategories().catch(() => []),
  ]);

  return (
    // THEME_INIT_SCRIPT adds the dark/light class to <html> before hydration,
    // so its className intentionally differs from the server render.
    <html lang="en" className={`${plusJakartaSans.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(organizationSchema(settings)) }} />
      </head>
      <body className="flex min-h-full flex-col bg-background text-dark">
        <GtmNoScript settings={settings} />
        <Analytics settings={settings} />
        <ThemeProvider>
          <AuthProvider>
            <CartProvider>
              <QuickViewProvider>
                <Header settings={settings} categories={categories} />
                <main className="flex-1">{children}</main>
                <div className="pb-16 sm:pb-0">
                  <Footer settings={settings} categories={categories} />
                </div>
                <MobileBottomNav />
                <WhatsAppButton whatsapp={settings?.whatsapp} siteName={settings?.site_name || "Barakahly"} />
                <CartDrawer />
                <QuickViewDrawer />
              </QuickViewProvider>
            </CartProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
