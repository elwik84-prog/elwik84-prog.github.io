// Booking emails. Real sending needs PIANO_SMTP_URL and PIANO_MAIL_FROM. PIANO_MAIL_PREVIEW=1 shows the
// email on screen instead (preview only). With neither, sending fails so no booking is silently lost.
export async function createMailer(env = process.env) {
  if (env.PIANO_SMTP_URL && env.PIANO_MAIL_FROM) {
    const { createTransport } = await import('nodemailer');
    const transport = createTransport(env.PIANO_SMTP_URL);
    return { send: ({ to, subject, text }) => transport.sendMail({ from: env.PIANO_MAIL_FROM, replyTo: env.PIANO_MAIL_REPLY_TO, to, subject, text }) };
  }
  if (env.PIANO_MAIL_PREVIEW === '1') return { preview: true, send: async () => {} };
  return { send: async () => { throw new Error('Email is not set up'); } };
}
