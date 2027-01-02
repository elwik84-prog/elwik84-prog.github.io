# Private booking and signing preview

Use fictional information only. This Node 24 service is a non-production preview.

Build the Astro site with `PUBLIC_PORTAL_PREVIEW=1 npm run build`. Start `node portal/server.mjs` with these environment variables.

- `PIANO_PORTAL_DB` is an absolute path to a private SQLite file outside the repository.
- `PIANO_GOOGLE_CONFIG_FILE` points to a private JSON file with `clientId`, `clientSecret` and `owners`, an array of objects with `email` and `name`. Keep it outside the repository with mode 0600.
- `PIANO_PORTAL_ORIGIN` is the exact browser origin, including scheme and port. Use HTTPS through a trusted proxy outside loopback.
- `PIANO_PORTAL_STATIC` is the built Astro directory. `PIANO_PORTAL_PORT` defaults to 8132. The server binds to loopback.

Register the exact `/auth/google/callback` URL on the shared development OAuth client and add the owners to its test users. Google sign in verifies the ID token, nonce and email, and binds each allowed email to its Google subject in SQLite. The owner allowlist controls access to the portal. Sessions expire after one hour or a restart. The old owner key is no longer accepted. Keep production OAuth credentials separate.

Open `/portal/` for fictional booking examples. A booking holds its times straight away, until it is declined or cancelled. The tutor can confirm it, decline it or suggest other times. The customer answers a suggestion from a private link at `/portal/request`. Availability is checked across selected weeks. In `/portal/owner`, the tutor checks travel and safeguarding arrangements, confirms a request, and copies the private signing link. Confirmation reserves the series atomically. A parent signs and can download a copy. The owner records actual teaching minutes and separate progress for each pupil. Earlier manual agreements and visits remain accessible.

Proposed rates are £35 per hour for an individual and £30 per hour per pupil for siblings. Choose 30, 45 or 60 minutes per pupil. Two 30-minute lessons cost £30 total and two 60-minute lessons cost £60 total. Three visits receive 5% off. The proposed thresholds are 10% off 4–7 visits, 15% off 8–11, 20% off 12–15 and 25% off 16 or more. Discounts apply to the whole requested series, excluding travel. Existing bookings retain their original pricing. Travel is 50p per billable mile per visit, up to 30 miles. With `PIANO_MAPS_KEY` set, customers enter a location and Google supplies the one-way driving distance from `PIANO_TRAVEL_FROM` (default Chelmsford); without it they can type miles. The tutor still confirms the billable distance. Rates and terms remain subject to confirmation before public launch.

SQLite tables are added without removing earlier records. Back up the database before updating the service. Invitations expire after seven days and prove possession of the link, not the signer's identity. Invitations and signed copies are shared manually. There is no email delivery.

Before real deployment, review the agreement, privacy information, retention and deletion, signer verification and delivery. Establish encrypted storage and backups, access auditing and a security review. The public GitHub Pages site cannot run this Node service. A public launch needs separately hosted backend infrastructure and a separate production data boundary.

Run `node --test portal/*.test.mjs src/booking.test.js` for the API and booking tests.

### Verified lesson reviews

The owner workspace can create a private, single-use review invitation after a signed booking has a recorded teaching visit and the owner confirms payment was received. Share the link privately with the customer. The customer signs in, chooses a public display name, rates the lessons and consents to publication. The owner can publish or reject the submitted review. Moderate for privacy, abuse and relevance, regardless of rating. Published reviews appear on the homepage with a verified purchaser badge. The badge relies on the owner's payment confirmation and delivery of the private link. There is no automatic payment processor verification.

Google review sign-in uses the configured Google web client and its existing `/auth/google/callback` URI. Microsoft, Facebook and X require separate app registrations. Supply a machine-local JSON file through `PIANO_REVIEWER_CONFIG_FILE` with optional `microsoft`, `facebook` and `x` objects containing `clientId` and `clientSecret`. Facebook also needs a supported `graphVersion` such as `v23.0`. Register each exact `/auth/reviewer/{provider}/callback` URL. Microsoft must allow personal Microsoft accounts for Outlook users. X requires a confidential OAuth 2.0 client with user authentication. Provider approval and access may be required. Only configured providers are displayed. Keep secrets outside Git and use separate production registrations and data.

## Payment

Customers choose to pay now or in person. Online payment uses Stripe Checkout and needs `PIANO_STRIPE_KEY` (a restricted
key, kept outside the repository). `PIANO_PAY_PREVIEW=1` shows the choice without taking money. Refunds are made by hand
in Stripe; the owner page flags paid bookings that were declined or cancelled.

## Booking email

A booking is held as unverified until the emailed link is opened; it is released after 24 hours. Set `PIANO_SMTP_URL`
(SMTP address with its login, kept outside the repository) and `PIANO_MAIL_FROM` to send real email, `PIANO_MAIL_REPLY_TO` for where replies go, and
`PIANO_OWNER_EMAIL` to tell the teacher about new requests. `PIANO_MAIL_PREVIEW=1` shows each email on screen instead and
is for the preview only. With none of these, booking returns an error.
