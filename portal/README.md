# Private booking and signing preview

Use fictional information only. This Node 24 service is a non-production preview. It is not approved for real pupil records or public launch.

Build the Astro site with `PUBLIC_PORTAL_PREVIEW=1 npm run build`. Start `node portal/server.mjs` with these environment variables.

- `PIANO_PORTAL_DB` is an absolute path to a private SQLite file outside the repository.
- `PIANO_PORTAL_KEY_FILE` points to a private file containing a randomly generated owner key of at least 32 characters. Keep it outside the repository with mode 0600.
- `PIANO_PORTAL_ORIGIN` is the exact browser origin, including scheme and port. Use HTTPS through a trusted proxy outside loopback.
- `PIANO_PORTAL_STATIC` is the built Astro directory. `PIANO_PORTAL_PORT` defaults to 8132. The server binds to loopback.

Open `/portal/` for fictional booking examples and language selection. The booking form requests a recurring weekly pattern. Availability is checked across all selected weeks, and requests do not reserve slots. In `/portal/owner`, the tutor checks travel and safeguarding arrangements, confirms a request, and copies the private signing link. Confirmation reserves the entire series atomically. A parent reviews and signs the agreement, and can download a copy. The owner records actual teaching minutes and separate progress for each pupil. Earlier manual agreements and visits remain accessible from the owner workspace.

Individual visits cost £40 for 60 minutes. A sibling visit costs £50 for two consecutive 30-minute lessons. Travel is 50p per billable mile per visit, up to 30 miles. The tutor enters the agreed billable distance. These rates and terms remain subject to confirmation before a public launch.

SQLite tables are added without removing the earlier agreements or visits. Back up the database before updating the service. Owner sessions expire after one hour or a restart. Invitations expire after seven days and prove possession of the link, not the signer's identity. Invitations and signed copies are shared manually. There is no email delivery.

Before real deployment, review the agreement and safeguarding terms, privacy information, retention and deletion, signer verification and delivery. Establish stronger owner authentication, encrypted storage and backups, access auditing and a security review. The public GitHub Pages site cannot run this Node service. A public launch needs separately hosted backend infrastructure and a separate production data boundary.

Run `node --test portal/*.test.mjs src/booking.test.js` for the API and booking tests.
