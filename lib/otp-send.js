import nodemailer from "nodemailer";

// Which login channels are configured on the server.
export function otpChannels() {
  const dev = process.env.OTP_DEV_LOG === "1" && !process.env.VERCEL; // local testing only
  return {
    email: dev || !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
    sms: dev || !!(process.env.MSG91_AUTH_KEY && process.env.MSG91_TEMPLATE_ID),
    dev,
  };
}

let transport;
function mailer() {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT || 465);
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transport;
}

export async function sendOtp(channel, target, code) {
  if (otpChannels().dev) {
    console.log(`[OTP dev] ${channel} ${target}: ${code}`);
    return;
  }
  if (channel === "email") {
    await mailer().sendMail({
      from: process.env.SMTP_FROM || `RoadsRide <${process.env.SMTP_USER}>`,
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
