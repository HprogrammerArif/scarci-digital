# Scarci Digital — Company Email & `/admin/inbox` Setup Guide

A simple, step-by-step checklist to run **`hello@scarcidigital.com`** directly inside your **Scarci Digital Admin Dashboard (`/admin/inbox`)** — with Gmail backup alerts for both you and Drew — for **$0/month**.

---

## How Everything Fits Together

```text
Client emails hello@scarcidigital.com
   │
   ▼
Cloudflare Email Worker (FREE — docs/cloudflare-email-worker.js)
   ├──► 1. Sends to https://www.scarcidigital.com/api/email/inbound
   │       ──► Appears in /admin/inbox (threaded & auto-linked to /admin/leads!)
   └──► 2. Also forwards backup copies to Arif & Drew Gmail (instant phone alerts + attachments)

When YOU or DREW compose / reply inside /admin/inbox or /admin/leads:
   Website (/admin) ──► Resend API ──► Client receives from "Scarci Digital <hello@scarcidigital.com>"
   └──► Saved in the thread so BOTH partners see every reply + lead auto-updates to "contacted"
```

---

## Part 0: What Is Already Done ✅

- [x] Domain `scarcidigital.com` is active on **Cloudflare** (`Drewblon20@gmail.com` account).
- [x] **Resend** sending DNS records are already in Cloudflare DNS (`send.scarcidigital.com`, `rsend.scarcidigital.com`, `resend._domainkey`, `_dmarc`).
- [x] Removed the conflicting Resend Receiving `MX` record (`receive-apne1.forge.rmta.net`).
- [x] **Cloudflare Email Routing** is now **Enabled** (`DNS records: Locked`) for `scarcidigital.com`.
- [x] Built the shared **`/admin/inbox`** UI, **`/api/email/inbound`** webhook, **`/admin/leads`** quick-reply buttons, and ready-to-paste **`docs/cloudflare-email-worker.js`**.

> **DNS Rule — Do NOT delete these existing records in Cloudflare:**
> - `scarcidigital.com` & `www.scarcidigital.com` (`CNAME` → Vercel website)
> - `send.scarcidigital.com`, `rsend.scarcidigital.com`, `resend._domainkey` (Resend sending)
> - `_dmarc.scarcidigital.com` (email security)
> - Cloudflare Email Routing's locked `MX` & `SPF` records

---

## Part 1: Finish Tomorrow with Drew (~10 Minutes Total)

### Step 1: Verify Both Destination Emails in Cloudflare
- [ ] In Cloudflare, go to **Email Service → Email Routing → Destination addresses**.
- [ ] Confirm **`work.mohammadarif@gmail.com`** is **Verified** (green).
- [ ] Next to **`drewblon20@gmail.com`**, click **`...` → Resend verification email** and have Drew click **Verify email address** so it also turns **Verified** (green).

### Step 2: Get Your Resend API Key (`re_...`)
- [ ] With Drew, log into [resend.com](https://resend.com) (the account that already has `scarcidigital.com` added).
- [ ] *(Optional tidy-up)* Under **Domains → `scarcidigital.com`**, toggle **Receiving** OFF (Cloudflare handles receiving now). Confirm **Sending** shows **Verified** (green).
- [ ] Go to **API Keys → Create API Key**:
  - **Name:** `Scarci Digital Dashboard`
  - **Permission:** `Sending access` (Domain: `scarcidigital.com`)
  - Copy the `re_...` key.

### Step 3: Set Environment Variables (Vercel & `.env.local`)
- [ ] Generate a random secret for `INBOUND_EMAIL_SECRET` (any long 32+ character random string, e.g. from `openssl rand -hex 32` or a password generator).
- [ ] Add these to **Vercel → Project (`scarcidigital`) → Settings → Environment Variables** (and to `.env.local` locally):
  ```env
  RESEND_API_KEY=re_paste_your_actual_key_here
  LEAD_FROM_EMAIL="Scarci Digital <leads@scarcidigital.com>"
  LEAD_NOTIFICATION_EMAIL=hello@scarcidigital.com
  MAIL_FROM_EMAIL="Scarci Digital <hello@scarcidigital.com>"
  INBOUND_EMAIL_SECRET=paste_your_long_random_secret_here
  # Optional: change to "true" if you want automatic confirmation emails sent to new contact form leads
  LEAD_AUTO_REPLY=false
  ```
- [ ] Make sure **Upstash for Redis** (`KV_REST_API_URL` / `KV_REST_API_TOKEN`) is connected in **Vercel → Storage** so leads and inbox emails are saved permanently.
- [ ] **Redeploy** the Vercel project so the new environment variables take effect.

### Step 4: Deploy the Cloudflare Email Worker (Connect Incoming Mail to `/admin/inbox`)
- [ ] In Cloudflare, go to **Email Service → Email Routing → Email Workers → Create Worker** (name it `scarci-digital-inbox`).
- [ ] Open [`docs/cloudflare-email-worker.js`](./cloudflare-email-worker.js), copy the entire file, paste it into the Cloudflare Worker editor, and click **Save and deploy**.
- [ ] In that Worker's **Settings → Variables and Secrets**, add:
  - `INBOUND_WEBHOOK_URL` = `https://www.scarcidigital.com/api/email/inbound`
  - `INBOUND_EMAIL_SECRET` = *(the exact same secret you set in Vercel in Step 3 — mark as Secret)*
  - `FORWARD_TO_1` = `work.mohammadarif@gmail.com`
  - `FORWARD_TO_2` = `drewblon20@gmail.com`
- [ ] Go to **Email Service → Email Routing → `scarcidigital.com` → Routing rules**:
  - Create or edit **`hello@scarcidigital.com`** → set **Action** to **Send to a Worker** → select `scarci-digital-inbox` → **Save**.

---

## Part 2: Final 2-Minute End-to-End Test

- [ ] **Test 1 — Receive in `/admin/inbox`:** Send a test email from a personal address to **`hello@scarcidigital.com`**.
  - Confirm it appears inside **`https://www.scarcidigital.com/admin/inbox`** (with a blue unread badge in the sidebar!).
  - Confirm a backup copy also lands in your and Drew's Gmail.
- [ ] **Test 2 — Reply from `/admin/inbox`:** Open that thread in `/admin/inbox`, write a reply, and click **Send reply**.
  - Confirm the test email receives your reply cleanly from **`Scarci Digital <hello@scarcidigital.com>`** in the same email thread!
- [ ] **Test 3 — Reply from `/admin/leads`:** Submit a test inquiry on `/contact`, open `/admin/leads`, click **Reply via Email**, send a reply, and confirm the lead automatically updates from `new` → `contacted`.

---

## Optional: Also Reply from Gmail Directly (If You Ever Want To)
If you or Drew ever want to send as `hello@scarcidigital.com` from Gmail in addition to `/admin/inbox`:
1. Gmail → **Settings (⚙️) → See all settings → Accounts and Import → Send mail as → Add another email address**.
2. Name: `Scarci Digital` | Email: `hello@scarcidigital.com`.
3. SMTP: `smtp.resend.com` | Port: `465` (SSL) | Username: `resend` | Password: your `re_...` Resend API key.
4. Confirm the verification email that lands in your inbox (and `/admin/inbox`).
