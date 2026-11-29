# SYNTV RADIO AdSense pre-submission checklist

This document records what the application can verify automatically and what the site owner must verify in the provider dashboards. A code change or successful deployment is not proof of Google AdSense approval.

## Safety defaults

Keep these server-side environment values unchanged until the related checks are complete:

- `ADS_ENABLED=false`
- `ADS_CMP_VERIFIED=false`

Do not add placeholder ad-slot IDs. Do not mark a CMP as verified merely because the site's own cookie-preference banner is visible.

## Publisher ownership verification

The root layout publishes the AdSense account meta tag through Next.js metadata:

- Publisher ID: `ca-pub-6652257842391620`
- Metadata key: `google-adsense-account`

After the correct application is deployed to the canonical domain, view the rendered page source (not only the React inspector) and confirm that the meta tag is present exactly once. Then use the AdSense Sites workflow to verify the site. The AdSense account's own verification result is authoritative.

## ads.txt

The repository contains `public/ads.txt` with:

```text
google.com, pub-6652257842391620, DIRECT, f08c47fec0942fa0
```

After deployment, request `https://syntv.online/ads.txt` and confirm HTTP 200, plain text content, and the exact publisher ID. Confirm the entry in the AdSense account if Google supplies a different account-specific line. Do not create duplicate or conflicting entries.

## Crawler access and canonical host

The application robots route allows general crawlers and disallows only private API/admin paths. The sitemap route includes public editorial pages and directory URLs. The Next.js configuration redirects `www.syntv.online` to `syntv.online`.

After deployment, verify:

- `https://syntv.online/robots.txt` returns HTTP 200.
- `https://syntv.online/sitemap.xml` returns valid XML and includes `/guides` and `/resources`.
- `https://www.syntv.online/` redirects permanently to the canonical host.
- Googlebot is not blocked by hosting protection, firewall rules, or an accidental robots rule.
- Search Console can fetch the sitemap and inspect the canonical homepage.

## Contact delivery and mailbox verification

The contact handler supports either a webhook or Resend. For Resend, configure all three server-side values in the production hosting project:

- `RESEND_API_KEY`
- `CONTACT_FROM_EMAIL` (a sender/domain verified with Resend)
- `CONTACT_TO_EMAIL` (include `hello@syntv.online` if that is the intended destination)

Alternatively, configure a public HTTPS `CONTACT_WEBHOOK_URL` and optional `CONTACT_WEBHOOK_SECRET`. A configured webhook takes precedence over Resend; an invalid webhook does not silently fall back to email.

Then perform a real end-to-end test from the production contact form:

1. Submit a unique test message using an inbox you control.
2. Confirm the form reports success.
3. Confirm the notification reaches `hello@syntv.online` (check spam/quarantine too).
4. Confirm the reply-to address is the test sender.
5. Confirm the submission appears in the admin contact-submissions area with a successful notification status.
6. If the message is saved but email delivery fails, inspect provider configuration and the admin delivery status before retrying.

Only after that test succeeds should the owner set `CONTACT_EMAIL_VERIFIED=true`. The public contact page deliberately avoids claiming that email delivery has been tested merely because an address is configured. Never commit API keys, webhook secrets, or other environment secrets to Git.

## Consent Management Platform (CMP)

The application's first-party cookie preference interface is not, by itself, proof of Google-certified CMP status.

For traffic in the EEA, UK, and Switzerland:

1. In the AdSense account, open Privacy & messaging and select a Google-certified CMP supported by the account.
2. Configure the applicable message, regions, vendors, and consent choices in the provider dashboard.
3. Publish the CMP configuration and follow Google's site-specific integration instructions.
4. Test the live site in the relevant regions or a supported consent test environment. Verify that the CMP is actually shown and that consent signals are passed before optional advertising technologies run.
5. Keep `ADS_CMP_VERIFIED=false` until the owner has confirmed the certification and live behavior. Do not set it based only on this code repository.

## Editorial content

The Guides index links to the Internet Radio Learning Center at `/resources`. The learning center provides original educational explanations about streaming architecture, audio formats, bitrate/data estimates, international radio discovery, playback troubleshooting, accessibility, directory metadata, and responsible listening.

Keep the material accurate and maintained. Add author/reviewer details only when a real person has reviewed the material. Do not add fabricated citations, testimonials, station reviews, audience figures, or claims of broadcaster endorsement.

## Final submission gate

Request AdSense review only after the correct SYNTV RADIO application is live on the canonical domain, the production contact form has passed a real delivery test, publisher ownership is confirmed, ads.txt and crawler access are verified, the required CMP is configured, and the public site provides useful original content.

AdSense approval is determined by Google; completing this checklist does not guarantee approval.
