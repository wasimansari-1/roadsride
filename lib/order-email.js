import { fmtDate, inr, PAY_METHOD_LABEL, PAY_STATUS_LABEL } from "./format";
import { esc, getMailer } from "./otp-send";

function paymentSummary(order) {
  const method = PAY_METHOD_LABEL[order.paymentMethod] || order.paymentMethod || "Cash on Delivery";
  const status = PAY_STATUS_LABEL[order.paymentStatus] || order.paymentStatus || "Pending";
  return `${method} (${status})`;
}

function formatAddress(c = {}) {
  return [c.address, c.landmark ? `Landmark: ${c.landmark}` : "", [c.city, c.state, c.pincode].filter(Boolean).join(", ")]
    .filter(Boolean)
    .join("\n");
}

function itemLinesText(items = []) {
  return items.map((it, idx) => {
    const parts = [`${idx + 1}. ${it.name}`];
    if (it.variant) parts.push(`   Pack/Option: ${it.variant}`);
    if (it.sku) parts.push(`   SKU: ${it.sku}`);
    if (it.includes?.length) parts.push(`   Units included: ${it.includes.join(", ")}`);
    if (it.gifts?.length) parts.push(`   Free gifts: ${it.gifts.join(", ")}`);
    parts.push(`   Quantity: ${it.qty} × ${inr(it.price)} = ${inr(it.price * it.qty)}`);
    return parts.join("\n");
  });
}

function itemRowsHtml(items = []) {
  return items
    .map((it) => {
      const details = [
        it.variant ? `<div style="color:#5f6470;font-size:12px;margin-top:2px;">Pack/Option: ${esc(it.variant)}</div>` : "",
        it.sku ? `<div style="color:#5f6470;font-size:12px;">SKU: ${esc(it.sku)}</div>` : "",
        it.includes?.length ? `<div style="color:#2a2d33;font-size:12px;margin-top:3px;"><strong>Units:</strong> ${esc(it.includes.join(", "))}</div>` : "",
        it.gifts?.length ? `<div style="color:#15803d;font-size:12px;margin-top:2px;"><strong>Free Gifts:</strong> ${esc(it.gifts.join(", "))}</div>` : "",
      ]
        .filter(Boolean)
        .join("");

      return `
        <tr>
          <td style="padding:10px 8px;border-bottom:1px solid #e9e6dc;vertical-align:top;">
            <div style="font-weight:600;color:#15171b;">${esc(it.name)}</div>
            ${details}
          </td>
          <td style="padding:10px 8px;border-bottom:1px solid #e9e6dc;text-align:center;vertical-align:top;white-space:nowrap;">${Number(it.qty) || 1}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #e9e6dc;text-align:right;vertical-align:top;white-space:nowrap;">${esc(inr(it.price))}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #e9e6dc;text-align:right;vertical-align:top;font-weight:600;white-space:nowrap;">${esc(inr(it.price * it.qty))}</td>
        </tr>`;
    })
    .join("");
}

function totalsRowsHtml(order) {
  const rows = [[`Subtotal`, inr(order.subtotal)]];
  if (order.discount > 0) rows.push([`Coupon${order.coupon ? ` (${order.coupon})` : ""}`, `−${inr(order.discount)}`]);
  if (order.prepaidDiscount > 0) rows.push([`Online payment discount`, `−${inr(order.prepaidDiscount)}`]);
  rows.push([`Delivery`, order.shipping > 0 ? inr(order.shipping) : "FREE"]);
  rows.push([`Total`, inr(order.total), true]);
  if (order.amountPaid > 0) rows.push([`Paid online`, inr(order.amountPaid)]);
  if (order.payLater > 0) rows.push([`Amount due on delivery`, inr(order.payLater), true]);

  return rows
    .map(
      ([label, value, bold]) => `
        <tr>
          <td style="padding:4px 0;color:${bold ? "#15171b" : "#5f6470"};font-weight:${bold ? "700" : "400"};font-size:${bold ? "15px" : "13px"};">${esc(label)}</td>
          <td style="padding:4px 0;text-align:right;color:#15171b;font-weight:${bold ? "700" : "500"};font-size:${bold ? "15px" : "13px"};">${esc(value)}</td>
        </tr>`
    )
    .join("");
}

function totalsText(order) {
  const lines = [`Subtotal: ${inr(order.subtotal)}`];
  if (order.discount > 0) lines.push(`Coupon${order.coupon ? ` (${order.coupon})` : ""}: -${inr(order.discount)}`);
  if (order.prepaidDiscount > 0) lines.push(`Online payment discount: -${inr(order.prepaidDiscount)}`);
  lines.push(`Delivery: ${order.shipping > 0 ? inr(order.shipping) : "FREE"}`);
  lines.push(`Total: ${inr(order.total)}`);
  if (order.amountPaid > 0) lines.push(`Paid online: ${inr(order.amountPaid)}`);
  if (order.payLater > 0) lines.push(`Amount due on delivery: ${inr(order.payLater)}`);
  return lines.join("\n");
}

function buildEmailLayout({ store, title, introHtml, order, extraFooterHtml = "" }) {
  const c = order.customer || {};
  const totalQty = (order.items || []).reduce((sum, i) => sum + (Number(i.qty) || 1), 0);
  const addressHtml = esc(formatAddress(c)).replace(/\n/g, "<br>");

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:#f6f6f4;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f6f4;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #e7e5df;border-radius:12px;font-family:Arial,Helvetica,sans-serif;color:#15171b;">
  <tr><td style="padding:20px 24px;border-bottom:3px solid #f5c518;font-size:20px;font-weight:bold;">${esc(store)}</td></tr>
  <tr><td style="padding:24px;font-size:14px;line-height:1.6;">
    ${introHtml}
    <div style="margin:16px 0;padding:12px 16px;background:#fffaea;border:1px solid #f5c518;border-radius:8px;">
      <div style="font-size:12px;color:#5f6470;">Order ID</div>
      <div style="font-size:18px;font-weight:700;letter-spacing:0.5px;">${esc(order.orderId)}</div>
      <div style="font-size:12px;color:#5f6470;margin-top:4px;">Placed: ${esc(fmtDate(order.createdAt, true))} · Payment: ${esc(paymentSummary(order))}</div>
    </div>

    <h3 style="margin:20px 0 8px;font-size:15px;color:#15171b;">Order Items (${totalQty} ${totalQty === 1 ? "unit" : "units"})</h3>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-top:1px solid #e9e6dc;font-size:13px;">
      <thead>
        <tr style="background:#fbfaf6;color:#5f6470;font-size:12px;">
          <th align="left" style="padding:8px;">Item &amp; Units</th>
          <th align="center" style="padding:8px;">Qty</th>
          <th align="right" style="padding:8px;">Price</th>
          <th align="right" style="padding:8px;">Amount</th>
        </tr>
      </thead>
      <tbody>${itemRowsHtml(order.items)}</tbody>
    </table>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;border-top:1px solid #e9e6dc;padding-top:10px;">
      ${totalsRowsHtml(order)}
    </table>

    <div style="margin-top:18px;padding:14px;border:1px solid #e9e6dc;border-radius:8px;background:#fbfaf6;">
      <div style="font-weight:700;margin-bottom:4px;">Customer &amp; Delivery Address</div>
      <div style="font-size:13px;color:#2a2d33;">
        <strong>${esc(c.name)}</strong> · ${esc(c.phone)}${c.email ? ` · ${esc(c.email)}` : ""}<br>
        ${addressHtml}
        ${order.note ? `<div style="margin-top:6px;color:#5f6470;"><strong>Note:</strong> ${esc(order.note)}</div>` : ""}
      </div>
    </div>

    ${extraFooterHtml}
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

function adminEmail(order, settings, adminTo) {
  const store = settings.storeName || "RoadsRide";
  const c = order.customer || {};
  const totalQty = (order.items || []).reduce((sum, i) => sum + (Number(i.qty) || 1), 0);
  const subject = `New Order ${order.orderId} · ${inr(order.total)} · ${c.name || "Customer"}`;
  const text = [
    `New order received on ${store}!`,
    ``,
    `Order ID: ${order.orderId}`,
    `Date: ${fmtDate(order.createdAt, true)}`,
    `Payment: ${paymentSummary(order)}`,
    ``,
    `Customer: ${c.name} (${c.phone}${c.email ? `, ${c.email}` : ""})`,
    `Address:`,
    formatAddress(c),
    order.note ? `Note: ${order.note}` : "",
    ``,
    `Items (${totalQty} ${totalQty === 1 ? "unit" : "units"}):`,
    ...itemLinesText(order.items),
    ``,
    totalsText(order),
  ]
    .filter((l) => l !== undefined)
    .join("\n");

  const html = buildEmailLayout({
    store: `${store} – New Order`,
    title: subject,
    order,
    introHtml: `<p style="margin:0 0 8px;font-size:15px;">A new order has been placed on <strong>${esc(store)}</strong>.</p>`,
    extraFooterHtml: `<p style="margin:16px 0 0;font-size:12px;color:#77797e;">Notification sent to ${esc(adminTo)}.</p>`,
  });

  return {
    subject,
    text,
    html,
    headers: { "X-Entity-Ref-ID": `admin-${order.orderId}-${Date.now()}` },
  };
}

function customerEmail(order, settings) {
  const store = settings.storeName || "RoadsRide";
  const c = order.customer || {};
  const firstName = (c.name || "").trim().split(/\s+/)[0] || "Customer";
  const totalQty = (order.items || []).reduce((sum, i) => sum + (Number(i.qty) || 1), 0);
  const deliveryWindow =
    settings.deliveryMinDays && settings.deliveryMaxDays
      ? `Estimated delivery: ${settings.deliveryMinDays}–${settings.deliveryMaxDays} days.`
      : "";
  const contact = [settings.phone, settings.email].filter(Boolean).join(" · ");
  const subject = `Order Confirmed: ${order.orderId} | ${store}`;

  const text = [
    `Hi ${firstName},`,
    ``,
    `Thank you for your order with ${store}! Your order details are below:`,
    ``,
    `Order ID: ${order.orderId}`,
    `Date: ${fmtDate(order.createdAt, true)}`,
    `Payment: ${paymentSummary(order)}`,
    ``,
    `Items ordered (${totalQty} ${totalQty === 1 ? "unit" : "units"}):`,
    ...itemLinesText(order.items),
    ``,
    totalsText(order),
    ``,
    `Delivery Address:`,
    `${c.name} (${c.phone})`,
    formatAddress(c),
    order.note ? `Note: ${order.note}` : "",
    ``,
    deliveryWindow,
    `You can track your order anytime using your mobile number on the ${store} website.`,
    contact ? `Need help? Contact us: ${contact}` : "",
    ``,
    `Team ${store}`,
  ]
    .filter((l) => l !== undefined && l !== "")
    .join("\n");

  const extraFooterHtml = `
    ${deliveryWindow ? `<p style="margin:16px 0 6px;font-size:13px;color:#2a2d33;">${esc(deliveryWindow)}</p>` : ""}
    <p style="margin:0 0 12px;font-size:13px;color:#5f6470;">You can track your order anytime on our website using your mobile number (${esc(c.phone)}).</p>
    <p style="margin:14px 0 0;font-size:12px;color:#77797e;border-top:1px solid #e9e6dc;padding-top:12px;">
      Need help? ${esc(contact)}${settings.address ? `<br>${esc(settings.address)}` : ""}
    </p>`;

  const html = buildEmailLayout({
    store,
    title: subject,
    order,
    introHtml: `<p style="margin:0 0 8px;font-size:15px;">Hi ${esc(firstName)},</p><p style="margin:0;">Thank you for ordering from <strong>${esc(store)}</strong>! We have received your order and will process it shortly.</p>`,
    extraFooterHtml,
  });

  return {
    subject,
    text,
    html,
    headers: { "X-Entity-Ref-ID": `cust-${order.orderId}-${Date.now()}` },
  };
}

/**
 * Sends order confirmation emails to both the store admin and the customer (when email is provided).
 * Never throws so an SMTP outage cannot block or fail an order.
 */
export async function sendOrderEmails(order, settings = {}) {
  const m = getMailer(settings);
  if (!m) {
    console.warn("Order email skipped: SMTP is not configured");
    return;
  }
  const { transport, config } = m;
  const adminTo = settings.email || config.user || "info.roadsride@gmail.com";
  const jobs = [];

  if (adminTo) {
    jobs.push(
      transport.sendMail({
        from: config.from,
        to: adminTo,
        replyTo: order.customer?.email || adminTo,
        ...adminEmail(order, settings, adminTo),
      })
    );
  }

  if (order.customer?.email) {
    jobs.push(
      transport.sendMail({
        from: config.from,
        to: order.customer.email,
        replyTo: adminTo,
        ...customerEmail(order, settings),
      })
    );
  }

  const results = await Promise.allSettled(jobs);
  for (const res of results) {
    if (res.status === "rejected") {
      console.error("Order email failed:", res.reason?.message || res.reason);
    }
  }
}
