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
    await mailer(c).sendMail({
      from: c.from,
      to: target,
      subject: `${code} is your RoadsRide login code`,
      text: `Your RoadsRide login code is ${code}. It is valid for 10 minutes. Do not share it with anyone.`,
      html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#15171b">
        <p>Your RoadsRide login code is</p>
        <p style="font-size:28px;font-weight:bold;letter-spacing:6px;margin:12px 0">${code}</p>
        <p style="color:#666">It is valid for 10 minutes. Do not share it with anyone.</p></div>`,
    });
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
