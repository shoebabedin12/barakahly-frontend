import Link from "next/link";
import type { Metadata } from "next";
import { getSettings } from "@/lib/queries";
import { IconBanknotes, IconShieldCheck, IconTruck, IconArrowPath } from "@/components/icons";

export const metadata: Metadata = {
  title: "About Us",
};

const PROMISES = [
  {
    icon: IconShieldCheck,
    title: "Honest products",
    body: "We describe every product as it really is, with real photos and clear specifications, so what arrives is what you expected.",
  },
  {
    icon: IconBanknotes,
    title: "Cash on Delivery",
    body: "Pay when the parcel is in your hands. No advance payment needed for COD orders.",
  },
  {
    icon: IconTruck,
    title: "Delivery across Bangladesh",
    body: "Inside Dhaka and to every district, with the delivery charge shown before you order.",
  },
  {
    icon: IconArrowPath,
    title: "Easy returns",
    body: "Received something damaged or wrong? Tell us within 3 days and we will make it right.",
  },
];

export default async function AboutPage() {
  const settings = await getSettings().catch(() => null);
  const siteName = settings?.site_name ?? "Barakahly";

  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <h1 className="mb-4 text-3xl font-bold text-dark">About {siteName}</h1>

      <div className="space-y-4 text-lg leading-relaxed text-dark/70">
        <p>
          {siteName} is an online shop from Bangladesh built on a simple idea: everyday shopping should carry{" "}
          <em>barakah</em>. We bring you quality home, kitchen, lifestyle and Islamic products, and we sell them the way
          we would want to buy them: honestly, at a fair price, and with care.
        </p>
        <p>
          Every product we list is chosen for its usefulness and quality. If something isn&apos;t right, we want to
          hear about it and fix it, because trust matters more to us than a single sale.
        </p>
      </div>

      <div className="mt-10 grid gap-5 sm:grid-cols-2">
        {PROMISES.map(({ icon: Icon, title, body }) => (
          <div key={title} className="rounded-2xl border border-black/10 p-5 dark:border-white/10">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-secondary/15 text-secondary">
              <Icon className="h-5 w-5" />
            </div>
            <h2 className="font-semibold text-dark">{title}</h2>
            <p className="mt-1 text-sm text-dark/70">{body}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 rounded-2xl bg-primary p-6 text-background">
        <h2 className="text-xl font-semibold">Get in touch</h2>
        <p className="mt-2 text-background/80">
          {settings?.address && <>Find us at {settings.address}. </>}
          {settings?.contact_phone && <>Call us on {settings.contact_phone}. </>}
          We are happy to help with orders, products and returns.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/contact" className="rounded-full bg-secondary px-5 py-2.5 text-sm font-semibold text-dark">
            Contact us
          </Link>
          <Link href="/products" className="rounded-full border border-background/30 px-5 py-2.5 text-sm font-semibold">
            Shop now
          </Link>
        </div>
      </div>
    </div>
  );
}
