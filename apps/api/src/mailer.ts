import { createTransport } from 'nodemailer';
import type { SmtpConfig } from './config';

const SMTP_TIMEOUT_MS = 10_000;

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

/**
 * IF-10: sends one plain-text email through the configured SMTP server. Port 465 uses TLS from
 * the start; other ports upgrade with STARTTLS, which is required when SMTP_USER is set (so
 * credentials never go in plain text) and used only when offered otherwise. Each connection stage
 * times out after 10 s because callers await the send and nodemailer's defaults outlast the proxy
 * timeout.
 */
export async function sendMail(smtp: SmtpConfig, mail: Mail): Promise<void> {
  // shortcut: one connection per email, fine for a handful of invites and resets; pool it if
  // the app ever sends in bulk.
  const transport = createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    requireTLS: Boolean(smtp.user),
    connectionTimeout: SMTP_TIMEOUT_MS,
    greetingTimeout: SMTP_TIMEOUT_MS,
    socketTimeout: SMTP_TIMEOUT_MS,
    ...(smtp.user ? { auth: { user: smtp.user, pass: smtp.password } } : {}),
  });
  await transport.sendMail({ from: smtp.from, ...mail });
}
