import { adminOnly } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getSettings } from "@/lib/store";
import { sendTestEmail } from "@/lib/otp-send";

export const dynamic = "force-dynamic";

// Sends a test message with the saved email account, to that same address.
export const POST = adminOnly(async () => {
  try {
    const to = await sendTestEmail(await getSettings(await getDb()));
    return Response.json({ ok: true, to });
  } catch (e) {
    const login = e.code === "EAUTH" || /Username and Password not accepted|Application-specific password/i.test(e.message || "");
    return Response.json(
      { error: login ? "Gmail did not accept this address and App Password. Check both and save again." : e.message === "No email account is set up" ? "Save a Gmail address and App Password first" : "Could not send the test email. Please try again." },
      { status: 400 }
    );
  }
});
