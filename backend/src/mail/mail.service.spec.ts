import { ConfigService } from '@nestjs/config';
import { EmailService } from './mail.service';

describe('EmailService', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('reports configured when Brevo API key and sender email are present', () => {
    const config = new ConfigService({
      APP_MAIL_ENABLED: 'true',
      APP_MAIL_PROVIDER: 'brevo',
      BREVO_API_KEY: 'xkeysib-test-key',
      BREVO_SENDER_EMAIL: 'trendy@inzirabus.rw',
      BREVO_SENDER_NAME: 'TRENDY',
    });

    const service = new EmailService(config);
    expect(service.isConfigured()).toBe(true);
    expect(service.getDefaultSender()).toEqual({
      email: 'trendy@inzirabus.rw',
      name: 'TRENDY',
    });
  });

  it('sends transactional email through Brevo API', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: jest.fn().mockResolvedValue({ messageId: '<msg-123>' }),
    });
    global.fetch = fetchMock;

    const config = new ConfigService({
      APP_MAIL_ENABLED: 'true',
      APP_MAIL_PROVIDER: 'brevo',
      BREVO_API_KEY: 'xkeysib-test-key',
      BREVO_SENDER_EMAIL: 'trendy@inzirabus.rw',
      BREVO_SENDER_NAME: 'TRENDY',
    });

    const service = new EmailService(config);
    const result = await service.sendTransactionalEmail({
      to: { email: 'customer@example.com', name: 'Alice' },
      subject: 'Welcome to TRENDY',
      htmlContent: '<p>Hello</p>',
      textContent: 'Hello',
    });

    expect(result).toEqual({ sent: true, messageId: '<msg-123>' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect((init.headers as Record<string, string>)['api-key']).toBe(
      'xkeysib-test-key',
    );
  });

  it('returns sent: false without throwing when Brevo returns an error', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: jest.fn().mockResolvedValue('Unauthorized'),
    });
    global.fetch = fetchMock;

    const config = new ConfigService({
      APP_MAIL_ENABLED: 'true',
      APP_MAIL_PROVIDER: 'brevo',
      BREVO_API_KEY: 'bad-key',
      BREVO_SENDER_EMAIL: 'trendy@inzirabus.rw',
    });

    const service = new EmailService(config);
    const result = await service.sendTransactionalEmail({
      to: 'customer@example.com',
      subject: 'Test',
      htmlContent: '<p>Test</p>',
    });

    expect(result).toEqual({ sent: false });
  });

  it('skips external call when mail is disabled', async () => {
    const fetchMock = jest.fn();
    global.fetch = fetchMock;

    const config = new ConfigService({
      APP_MAIL_ENABLED: 'false',
      NODE_ENV: 'development',
    });

    const service = new EmailService(config);
    const result = await service.sendTransactionalEmail({
      to: 'customer@example.com',
      subject: 'Test',
      htmlContent: '<p>Test</p>',
      textContent: 'Test',
    });

    expect(result).toEqual({ sent: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
