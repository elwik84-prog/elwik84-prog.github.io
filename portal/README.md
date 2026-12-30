# Private signing preview

This is a non-production demonstration using fictional data only. It must not be connected to real pupil records or used to issue real agreements.

Requires Node 24 with built-in SQLite. Build the Astro site with `PUBLIC_PORTAL_PREVIEW=1 npm run build` to display the portal links. Start `node portal/server.mjs` with these environment variables.

- `PIANO_PORTAL_DB` is an absolute path to a private SQLite file outside the repository.
- `PIANO_PORTAL_KEY_FILE` points to a private file containing a randomly generated owner key of at least 32 characters. Keep the file outside the repository with mode 0600.
- `PIANO_PORTAL_ORIGIN` is the exact browser origin, including scheme and port. Use HTTPS through a trusted proxy outside loopback.
- `PIANO_PORTAL_STATIC` is the built Astro directory. `PIANO_PORTAL_PORT` defaults to 8132. The server binds only to loopback.

Open `/portal/` for a fictional sample. The owner workspace at `/portal/owner` creates expiring private invitation links, revokes unsigned invitations, downloads agreements and records completed visits. Share invitation links privately. The link proves possession, not the identity of the signer. Download and provide the signed copy to the customer manually.

The database stores the terms snapshot and hash, signature name, timestamp and early-start acknowledgement. It stores one teaching duration per visit. The owner session expires after one hour and is lost on restart.

Before any real deployment, review the agreement and privacy information, establish identity verification and durable delivery of signed copies, configure stronger owner authentication, encrypted storage and backups, retention and deletion, access auditing, and security review. Separate production credentials and data from this preview. The preview has no email delivery or automatic calendar conflict handling.

Run the API tests with `node --test portal/server.test.mjs`.
