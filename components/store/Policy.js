"use client";

import { useStore } from "./context";
import { PageHead } from "./ui";
import NotFound from "./NotFound";
import { inr } from "@/lib/format";

function pages(s) {
  const contact = [s.phone, s.email].filter(Boolean).join(" or ");
  return {
    shipping: {
      title: "Shipping policy",
      sections: [
        ["Where we deliver", ["We deliver to most pincodes across India through trusted courier partners."]],
        [
          "Delivery charges",
          [
            s.freeShippingAbove > 0
              ? `Delivery is free on orders of ${inr(s.freeShippingAbove)} and above. A flat fee of ${inr(s.shippingFee)} applies to smaller orders.`
              : "Delivery is free on all orders.",
          ],
        ],
        [
          "Dispatch and delivery time",
          [
            "Orders are confirmed by phone and usually dispatched within 1–2 working days.",
            "Most orders arrive within 3–7 working days after dispatch, depending on your location. Remote areas can take longer.",
          ],
        ],
        ["Tracking", ["Once your order ships, you can see the courier and tracking number on the Track Order page using your mobile number."]],
        ["Cash on Delivery", ["Please keep the exact amount ready. You can pay the delivery partner in cash or by UPI where available."]],
      ],
    },
    refund: {
      title: "Returns & refunds",
      sections: [
        ["10-day returns", ["You can return a product within 10 days of delivery if it is unused, in its original packaging, and with all accessories and free gifts included."]],
        [
          "Damaged or wrong item",
          ["If you receive a damaged, defective or wrong product, contact us within 48 hours of delivery with photos or an unboxing video. We will arrange a free replacement or a full refund."],
        ],
        ["How to start a return", [`Contact us on WhatsApp or at ${contact} with your order ID and the reason for return. We will share the pickup or shipping details.`]],
        [
          "Refunds",
          [
            "After we receive and check the returned item, the refund is processed within 5–7 working days.",
            "For Cash on Delivery orders, refunds are sent by UPI or bank transfer to the account details you share with us.",
          ],
        ],
        ["Items that cannot be returned", ["Products that are used, washed, damaged by the customer, or missing parts or packaging cannot be returned."]],
      ],
    },
    privacy: {
      title: "Privacy policy",
      sections: [
        ["What we collect", ["When you place an order we collect your name, mobile number, email (optional) and delivery address. When you contact us we store your message."]],
        ["How we use it", ["We use your details only to process and deliver your order, contact you about it, and reply to your questions. If you join our newsletter we may email you offers; you can unsubscribe at any time."]],
        ["Sharing", ["We share your name, phone and address only with our courier partner to deliver your order. We never sell your data."]],
        ["Storage and security", ["Your data is stored on secure servers. Payment is collected on delivery, so we never see or store card details."]],
        ["Your choices", [`To view, correct or delete your data, contact us at ${contact}.`]],
      ],
    },
    terms: {
      title: "Terms & conditions",
      sections: [
        ["About these terms", ["By using this website and placing an order, you agree to these terms. RoadsRide may update them from time to time."]],
        ["Products and prices", ["We try to show products, images and prices accurately. Colours may look slightly different on your screen. Prices include applicable taxes and can change without notice. The price at the time of your order is what you pay."]],
        ["Orders", ["An order is confirmed when we call or message you to verify it. We may cancel an order if a product is out of stock, the address cannot be served, or the order looks fraudulent. If you have already paid, you get a full refund."]],
        ["Product use", ["Install and use products as described. Accessories such as mirrors, mounts and fresheners must not block your view, controls or airbags. RoadsRide is not responsible for damage caused by incorrect use."]],
        ["Contact", [`For any questions about these terms, contact us at ${contact}.`]],
      ],
    },
  };
}

export default function Policy({ page }) {
  const { settings } = useStore();
  const p = pages(settings)[page];
  if (!p) return <NotFound />;

  return (
    <>
      <PageHead title={p.title} crumbs={[{ label: p.title }]} />
      <article className="container-x max-w-3xl pt-8 sm:pt-12">
        <div className="space-y-8">
          {p.sections.map(([h, paras]) => (
            <section key={h}>
              <h2 className="mb-2 text-lg font-semibold">{h}</h2>
              {paras.map((t, i) => (
                <p key={i} className="mt-2 leading-relaxed text-muted">
                  {t}
                </p>
              ))}
            </section>
          ))}
        </div>
        <nav className="mt-12 flex flex-wrap gap-2 border-t border-line pt-6 text-sm">
          {[
            ["shipping", "Shipping"],
            ["refund", "Returns"],
            ["privacy", "Privacy"],
            ["terms", "Terms"],
          ].map(([k, l]) => (
            <a key={k} href={`#/policy/${k}`} className={`rounded-full border px-3 py-1.5 ${k === page ? "border-ink bg-ink text-white" : "border-line hover:border-ink/40"}`}>
              {l}
            </a>
          ))}
        </nav>
      </article>
    </>
  );
}
