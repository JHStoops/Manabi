import { createTransport } from 'nodemailer';
import type { SmtpConfig } from './config';
import { sendMail } from './mailer';

jest.mock('nodemailer');

const sendMailMock = jest.fn().mockResolvedValue(undefined);
const createTransportMock = jest.mocked(createTransport);

const base: SmtpConfig = {
  host: 'smtp.example.com',
  port: 587,
  from: 'Manabi <noreply@example.com>',
  user: 'user',
  password: 'secret',
};
const mail = { to: 'a@example.com', subject: 'Hi', text: 'Body' };

function lastOptions(): Record<string, unknown> {
  return createTransportMock.mock.calls[0]![0] as unknown as Record<string, unknown>;
}

describe('sendMail (IF-10)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    createTransportMock.mockReturnValue({ sendMail: sendMailMock } as never);
  });

  it('sets all three connection timeouts to 10 s', async () => {
    await sendMail(base, mail);
    expect(lastOptions()).toMatchObject({
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 10_000,
    });
  });

  it('requires TLS and sends auth when credentials are set on a non-465 port', async () => {
    await sendMail(base, mail);
    expect(lastOptions()).toMatchObject({
      secure: false,
      requireTLS: true,
      auth: { user: 'user', pass: 'secret' },
    });
  });

  it('does not require TLS or send auth for an unauthenticated relay', async () => {
    await sendMail({ ...base, user: '', password: '' }, mail);
    expect(lastOptions().requireTLS).toBe(false);
    expect(lastOptions()).not.toHaveProperty('auth');
  });

  it('uses implicit TLS on port 465', async () => {
    await sendMail({ ...base, port: 465 }, mail);
    expect(lastOptions().secure).toBe(true);
  });

  it('forwards from and the mail to the transport', async () => {
    await sendMail(base, mail);
    expect(sendMailMock).toHaveBeenCalledWith({ from: base.from, ...mail });
  });
});
