# Scarci Digital — Company Email & `/admin/inbox` Setup Guide

A simple, step-by-step checklist to run **`hello@scarcidigital.com`** directly inside your **Scarci Digital Admin Dashboard (`/admin/inbox`)** for **$0/month**.

Both you and Drew simply log into **`https://www.scarcidigital.com/admin/inbox`** to read incoming emails, view linked leads, and send/reply as **`hello@scarcidigital.com`**. *(Drew does NOT need to verify anything in Cloudflare or Gmail to use `/admin/inbox`.)*

---

## How Everything Fits Together

```text
Client emails hello@scarcidigital.com
   │
   ▼
Cloudflare Email Worker (FREE — docs/cloudflare-email-worker.js)
   ├──► 1. Sends to https://www.scarcidigital.com/api/email/inbound
   │       ──► Appears in /admin/inbox (both Arif & Drew see it!)
   └──► 2. Forwards a backup copy to work.mohammadarif@gmail.com (phone alerts + large attachments)

When YOU or DREW compose / reply inside /admin/inbox or /admin/leads:
   Website (/admin) ──► Resend API ──► Client receives from "Scarci Digital <hello@scarcidigital.com>"
   └──► Saved in the thread so BOTH partners see every reply + lead auto-updates to "contacted"
```

---

## Part 0: Already Done ✅

- [x] Domain `scarcidigital.com` is active on **Cloudflare**.
- [x] **Resend** sending DNS records are already in Cloudflare DNS (`send.scarcidigital.com`, `rsend.scarcidigital.com`, `resend._domainkey`, `_dmarc`).
- [x] Removed the conflicting Resend Receiving `MX` record (`receive-apne1.forge.rmta.net`).
- [x] **Cloudflare Email Routing** is **Enabled** (`DNS records: Locked`) and `work.mohammadarif@gmail.com` is **Verified**.
- [x] Built and pushed **`/admin/inbox`**, **`/api/email/inbound`**, **`/admin/leads`** quick-reply buttons, and **`docs/cloudflare-email-worker.js`**.

> **DNS Rule — Do NOT delete these records in Cloudflare:**
> - `scarcidigital.com` & `www.scarcidigital.com` (`CNAME` → Vercel website)
> - `send.scarcidigital.com`, `rsend.scarcidigital.com`, `resend._domainkey` (Resend sending)
> - `_dmarc.scarcidigital.com` (email security)
> - Cloudflare Email Routing's locked `MX` & `SPF` records

---

## Part 1: What YOU Can Finish Yourself Right Now (~5 Minutes)

### Step 1: Deploy the Cloudflare Email Worker
- [ ] In Cloudflare, go to **Email Service → Email Routing → Email Workers → Create Worker** (name: `scarci-digital-inbox`).
- [ ] Copy the entire contents of [`docs/cloudflare-email-worker.js`](./cloudflare-email-worker.js), paste it into the Cloudflare Worker editor, and click **Save and deploy**.
- [ ] Open that Worker's **Settings → Variables and Secrets** and add these 3 values:
  - `INBOUND_WEBHOOK_URL` = `https://www.scarcidigital.com/api/email/inbound`
  - `INBOUND_EMAIL_SECRET` = *(create any long 32+ character random secret — save it for Step 2!)*
  - `FORWARD_TO_1` = `work.mohammadarif@gmail.com`
  - *(Optional only if Drew also wants Gmail copies later: `FORWARD_TO_2` = `drewblon20@gmail.com` after Drew verifies it in Cloudflare.)*
- [ ] Go to **Email Service → Email Routing → `scarcidigital.com` → Routing rules**:
  - Edit **`hello@scarcidigital.com`** → set **Action** to **Send to a Worker** → select **`scarci-digital-inbox`** → **Save**.

### Step 2: Add Environment Variables in Vercel (and `.env.local`)
- [ ] In **Vercel → Project (`scarcidigital`) → Settings → Environment Variables**, add:
  ```env
  INBOUND_EMAIL_SECRET=paste_the_exact_same_secret_from_Step_1
  MAIL_FROM_EMAIL="Scarci Digital <hello@scarcidigital.com>"
  LEAD_FROM_EMAIL="Scarci Digital <leads@scarcidigital.com>"
  LEAD_NOTIFICATION_EMAIL=hello@scarcidigital.com
  LEAD_AUTO_REPLY=false
  ```
- [ ] Check **Vercel → Storage**: make sure **Upstash for Redis** (`KV_REST_API_URL` & `KV_REST_API_TOKEN`) is connected so emails and leads persist permanently.
- [ ] Check **Vercel → Environment Variables**: make sure `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET` are set to strong production values (not `12345678`).
- [ ] Click **Redeploy** in Vercel.

> ✅ **As soon as Part 1 is done, RECEIVING emails in `https://www.scarcidigital.com/admin/inbox` works LIVE immediately!**

---

## Part 2: Only 1 Thing Needed from Drew Tomorrow (~2 Minutes)

- [ ] Ask Drew for a **Resend API Key (`re_...`)** from [resend.com](https://resend.com) (under the account connected to `scarcidigital.com` → **API Keys → Create API Key → Sending access** for `scarcidigital.com`).
  - *(Optional tidy-up in Resend: toggle **Receiving** OFF on `scarcidigital.com` since Cloudflare handles receiving now.)*
- [ ] Paste that key into **Vercel → Environment Variables** (and local `.env.local`):
  ```env
  RESEND_API_KEY=re_paste_key_here
  ```
- [ ] Click **Redeploy** in Vercel.

> ✅ **Now SENDING & REPLYING directly from `/admin/inbox` and `/admin/leads` as `hello@scarcidigital.com` is 100% live!**

---

## Part 3: Final 2-Minute End-to-End Test

- [ ] **Receive test:** Email `hello@scarcidigital.com` from another address → confirm it appears in `/admin/inbox` (with a blue unread badge in the sidebar) AND in your Gmail backup.
- [ ] **Reply test:** Open that thread in `/admin/inbox` → click **Send reply** → confirm the sender receives your reply from **`Scarci Digital <hello@scarcidigital.com>`** in the same thread.
- [ ] **Lead test:** Submit a test message on `/contact` → open `/admin/leads` → click **Reply via Email** → send a reply → confirm lead status automatically updates from `new` → `contacted`.

---

## Optional Nice-to-Haves Later
- **Company Cal.com link:** Update `NEXT_PUBLIC_BOOKING_URL` in Vercel once you have a `scarcidigital` Cal.com link instead of a personal one.
- **Auto-reply to new leads:** Change `LEAD_AUTO_REPLY=true` in Vercel if you want every new contact form submission to automatically receive a polite confirmation email from `hello@scarcidigital.com`.
