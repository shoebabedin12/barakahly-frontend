import { deliveryTime } from "@/lib/delivery";
import type { CheckoutOptions } from "@/lib/types";
import { IconBanknotes, IconTruck } from "./icons";

/** What delivery costs and how to pay, right under the hero. Everything here comes from the live checkout options. */
export function ShoppingPromises({ options }: { options: CheckoutOptions | null }) {
  if (!options) return null;
  const hasCod = options.payment_methods.some((method) => method.code === "cod");
  const items = [
    ...(hasCod ? [{ icon: IconBanknotes, title: "Cash on Delivery", text: "Pay when you receive it" }] : []),
    ...options.shipping_zones.map((zone) => ({
      icon: IconTruck,
      title: `${zone.name} ${Number(zone.charge).toFixed(0)} ৳`,
      text: `Delivery in ${deliveryTime(zone.name)}`,
    })),
  ].slice(0, 4);
  if (items.length === 0) return null;

  return (
    <ul className="mx-auto flex max-w-[100rem] flex-col gap-x-10 gap-y-3 px-4 py-5 sm:flex-row sm:flex-wrap sm:justify-center">
      {items.map((item) => (
        <li key={item.title} className="flex items-center gap-3">
          <item.icon className="h-6 w-6 shrink-0 text-primary" />
          <p className="text-sm text-dark/75">
            <span className="font-bold text-dark">{item.title}</span>
            <span className="ml-2">{item.text}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}
