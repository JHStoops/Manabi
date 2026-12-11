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
 * credentials never go in plain text) and used only when offered otherwise.
 * Connecting (DNS, TCP, greeting, STARTTLS) gets 10 s in all, and each later reply 10 s of
 * idle time, because callers await the send and nodemailer's defaults outlast the proxy timeout.
 */
export async function sendMail(smtp: SmtpConfig, mail: Mail): Promise<void> {
  // shortcut: one connection per email, fine for a handful of invites and resets; pool it if
  // the app ever sends in bulk.
  const transport = createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.port === 465,
    requireTLS: Boolean(smtp.user),
    // shortcut: no cap on the whole send, so a relay slow on every reply can still pass the 60 s
    // proxy limit, and a slow reply after DATA can report a delivered mail as not emailed (the
    // invite link is still returned); move sends to a pg-boss job if that happens.
    connectionTimeout: SMTP_TIMEOUT_MS,
    greetingTimeout: SMTP_TIMEOUT_MS,
    socketTimeout: SMTP_TIMEOUT_MS,
    ...(smtp.user ? { auth: { user: smtp.user, pass: smtp.password } } : {}),
  });
  await transport.sendMail({ from: smtp.from, ...mail });
}

/** #388: what to log of a failed send. The whole error carries the rejected recipient's address. */
export const mailErrorFields = (err: unknown) => {
  const { code, responseCode } = err as { code?: string; responseCode?: number };
  return { code, responseCode };
};
