/**
 * Scarci Digital — Cloudflare Email Worker (Zero Dependencies)
 *
 * Paste this directly into Cloudflare:
 *   Email Service -> Email Routing -> Email Workers -> Create Worker
 *
 * Then add these Environment Variables / Secrets in the Worker's Settings -> Variables:
 *   - INBOUND_WEBHOOK_URL   = https://www.scarcidigital.com/api/email/inbound
 *   - INBOUND_EMAIL_SECRET  = <exact same random secret set in Vercel env vars>
 *   - FORWARD_TO_1          = work.mohammadarif@gmail.com  (must be Verified in Cloudflare)
 *   - FORWARD_TO_2          = drewblon20@gmail.com         (optional; must be Verified in Cloudflare)
 *
 * Finally, in Email Routing -> Routing rules -> scarcidigital.com:
 *   Set `hello@scarcidigital.com` Action = "Send to a Worker" -> select this Worker.
 */

export default {
  async email(message, env, ctx) {
    // 1. Always forward backup copies to verified Gmail inboxes (for phone alerts & large attachments)
    const backups = [env.FORWARD_TO_1, env.FORWARD_TO_2].filter(Boolean);
    for (const dest of backups) {
      try {
        await message.forward(dest);
      } catch (err) {
        console.error(`Failed to forward backup to ${dest}:`, err);
      }
    }

    // 2. Push raw email to the Scarci Digital /admin/inbox webhook
    if (!env.INBOUND_WEBHOOK_URL || !env.INBOUND_EMAIL_SECRET) {
      console.warn("INBOUND_WEBHOOK_URL or INBOUND_EMAIL_SECRET missing; skipped dashboard sync.");
      return;
    }

    try {
      const raw = await new Response(message.raw).text();
      const res = await fetch(env.INBOUND_WEBHOOK_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.INBOUND_EMAIL_SECRET}`,
        },
        body: JSON.stringify({
          from: message.from,
          to: message.to,
          subject: message.headers.get("subject") || "(No subject)",
          raw,
        }),
      });

      if (!res.ok) {
        console.error("Dashboard inbound webhook failed:", res.status, await res.text());
      }
    } catch (err) {
      console.error("Dashboard inbound webhook error:", err);
    }
  },
};
