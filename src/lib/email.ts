import nodemailer from 'nodemailer';

/**
 * Outgoing e-mail via configurable SMTP (self-hosted friendly).
 * Without SMTP_HOST configured, e-mails are logged to the server console
 * in development and rejected in production.
 */

interface Mail {
  to: string;
  subject: string;
  text: string;
}

function smtpConfigured(): boolean {
  return !!process.env.SMTP_HOST;
}

export async function sendMail(mail: Mail): Promise<void> {
  if (!smtpConfigured()) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('SMTP is not configured (set SMTP_HOST etc.)');
    }
    console.info(
      `[email:dev] to=${mail.to} subject=${JSON.stringify(mail.subject)}\n${mail.text}`,
    );
    return;
  }

  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });

  await transport.sendMail({
    from: process.env.SMTP_FROM ?? process.env.SMTP_USER,
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
  });
}
