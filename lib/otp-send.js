import nodemailer from "nodemailer";

// Email account for login codes: the Gmail + App Password saved in Admin → Settings,
// else SMTP_* environment variables.
export function smtpConfig(s = {}) {
  if (s.smtpUser && s.smtpPass) {
    return { host: "smtp.gmail.com", port: 465, user: s.smtpUser, pass: s.smtpPass, from: `${s.storeName || "RoadsRide"} <${s.smtpUser}>` };
  }
  const e = process.env;
  if (e.SMTP_HOST && e.SMTP_USER && e.SMTP_PASS) {
    return { host: e.SMTP_HOST, port: Number(e.SMTP_PORT || 465), user: e.SMTP_USER, pass: e.SMTP_PASS, from: e.SMTP_FROM || `RoadsRide <${e.SMTP_USER}>` };
  }
  return null;
}

// Which login channels are set up. s: the store settings.
export function otpChannels(s) {
  const dev = process.env.OTP_DEV_LOG === "1" && !process.env.VERCEL; // local testing only
  return {
    email: dev || !!smtpConfig(s),
    sms: dev || !!(process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID),
    dev,
  };
}

// One connection pool per account, rebuilt when the admin changes the account.
let transport;
let transportKey = "";
function mailer(c) {
  const key = `${c.host}|${c.port}|${c.user}|${c.pass}`;
  if (!transport || key !== transportKey) {
    transport = nodemailer.createTransport({ host: c.host, port: c.port, secure: c.port === 465, auth: { user: c.user, pass: c.pass } });
    transportKey = key;
  }
  return transport;
}

export function getMailer(s = {}) {
  const c = smtpConfig(s);
  if (!c) return null;
  return { transport: mailer(c), config: c };
}

// Sends a test message to the store's own address (Admin → Settings → "Send test email").
export async function sendTestEmail(s) {
  const c = smtpConfig(s);
  if (!c) throw new Error("No email account is set up");
  await mailer(c).sendMail({
    from: c.from,
    to: c.user,
    subject: "Test email from your RoadsRide website",
    text: "Email is working. Customers will get their login codes from this address.",
  });
  return c.user;
}

export async function sendOtp(channel, target, code, s) {
  if (otpChannels(s).dev) {
    console.log(`[OTP dev] ${channel} ${target}: ${code}`);
    return;
  }
  if (channel === "email") {
    const c = smtpConfig(s);
    await mailer(c).sendMail({ from: c.from, to: target, replyTo: s?.email || c.user, ...otpEmail(code, s || {}) });
    return;
  }
  // MSG91 OTP API (needs an approved DLT template that contains the ##OTP## variable).
  const url = new URL("https://control.msg91.com/api/v5/otp");
  url.searchParams.set("template_id", process.env.MSG91_TEMPLATE_ID);
  url.searchParams.set("mobile", `91${target}`);
  url.searchParams.set("otp", code);
  const r = await fetch(url, { method: "POST", headers: { authkey: process.env.MSG91_AUTH_KEY, "Content-Type": "application/json" } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.type === "error") throw new Error(`MSG91: ${d.message || r.status}`);
}

export const esc = (v) => String(v || "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);

// A complete, plain transactional email (text + simple HTML, no links or images):
// short, clearly explains why it was sent, and says who sent it, which spam filters look for.
function otpEmail(code, s) {
  const store = s.storeName || "RoadsRide";
  const contact = [s.phone, s.email].filter(Boolean).join(" · ");
  const text = [
    `Hello,`,
    ``,
    `Your ${store} verification code is: ${code}`,
    ``,
    `Enter this code on the ${store} website to log in or finish creating your account. The code is valid for 10 minutes.`,
    ``,
    `If you did not ask for this code, you can ignore this email. Your account is safe. Never share this code with anyone; ${store} will never ask you for it.`,
    ``,
    `Thank you,`,
    `Team ${store}`,
    contact,
    s.address || "",
  ].join("\n");
  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Your ${esc(store)} verification code</title></head>
<body style="margin:0;padding:0;background:#f6f6f4;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f6f4;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e7e5df;border-radius:12px;font-family:Arial,Helvetica,sans-serif;color:#15171b;">
<tr><td style="padding:20px 24px;border-bottom:3px solid #f5c518;font-size:20px;font-weight:bold;">${esc(store)}</td></tr>
<tr><td style="padding:24px;font-size:15px;line-height:1.6;">
<p style="margin:0 0 12px;">Hello,</p>
<p style="margin:0 0 16px;">Use this verification code to log in or finish creating your ${esc(store)} account:</p>
<p style="margin:0 0 16px;font-size:30px;font-weight:bold;letter-spacing:8px;text-align:center;background:#fffaea;border:1px solid #f5c518;border-radius:8px;padding:14px 0;">${code}</p>
<p style="margin:0 0 12px;">The code is valid for 10 minutes.</p>
<p style="margin:0 0 12px;color:#55585e;font-size:13px;">If you did not ask for this code, you can ignore this email. Your account is safe. Never share this code with anyone; ${esc(store)} will never ask you for it.</p>
<p style="margin:16px 0 0;">Thank you,<br>Team ${esc(store)}</p>
</td></tr>
<tr><td style="padding:16px 24px;border-top:1px solid #e7e5df;font-size:12px;line-height:1.5;color:#77797e;">
${esc(contact)}${s.address ? "<br>" + esc(s.address) : ""}<br>You received this email because this address was entered to log in or sign up on the ${esc(store)} website.
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
  return {
    subject: `Your ${store} verification code is ${code}`,
    text,
    html,
    // A unique id so Gmail does not fold separate codes into one conversation.
    headers: { "X-Entity-Ref-ID": `${Date.now()}-${Math.random().toString(36).slice(2)}` },
  };
}
