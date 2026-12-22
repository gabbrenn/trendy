import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface EmailParticipant {
  email: string;
  name?: string;
}

export interface SendTransactionalEmailOptions {
  to: EmailParticipant | string;
  subject: string;
  htmlContent: string;
  textContent?: string;
  sender?: EmailParticipant;
}

export interface SendEmailResult {
  sent: boolean;
  messageId?: string;
}

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    const enabled =
      this.config.get<string>('APP_MAIL_ENABLED', 'true') === 'true';
    const provider = this.config
      .get<string>('APP_MAIL_PROVIDER', 'brevo')
      .toLowerCase();
    const apiKey = this.config.get<string>('BREVO_API_KEY')?.trim();
    const senderEmail = this.getDefaultSender().email;

    return enabled && provider === 'brevo' && Boolean(apiKey && senderEmail);
  }

  getDefaultSender(): EmailParticipant {
    const email = (
      this.config.get<string>('BREVO_SENDER_EMAIL') ||
      this.config.get<string>('EMAIL_FROM') ||
      ''
    ).trim();
    const name = (
      this.config.get<string>('BREVO_SENDER_NAME') ||
      this.config.get<string>('EMAIL_FROM_NAME') ||
      'TRENDY'
    ).trim();

    return { email, name };
  }

  async sendTransactionalEmail(
    options: SendTransactionalEmailOptions,
  ): Promise<SendEmailResult> {
    const recipient: EmailParticipant =
      typeof options.to === 'string' ? { email: options.to } : options.to;
    const sender = options.sender ?? this.getDefaultSender();

    if (!this.isConfigured()) {
      const env = this.config.get<string>('NODE_ENV', 'development');
      if (env === 'production') {
        this.logger.error(
          `Brevo email service is not configured; could not send "${options.subject}".`,
        );
      } else {
        this.logger.log(
          `[DEV EMAIL] To: ${recipient.email} | Subject: ${options.subject} | ${options.textContent ?? ''}`,
        );
      }
      return { sent: false };
    }

    const apiKey = this.config.get<string>('BREVO_API_KEY')!.trim();
    const body = {
      sender: {
        email: sender.email,
        ...(sender.name ? { name: sender.name } : {}),
      },
      to: [
        {
          email: recipient.email,
          ...(recipient.name ? { name: recipient.name } : {}),
        },
      ],
      subject: options.subject,
      htmlContent: options.htmlContent,
      ...(options.textContent ? { textContent: options.textContent } : {}),
    };

    try {
      const response = await fetch(BREVO_API_URL, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          'api-key': apiKey,
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        this.logger.error(
          `Brevo rejected email "${options.subject}" to ${recipient.email} (HTTP ${response.status})${errorText ? `: ${errorText.slice(0, 200)}` : ''}`,
        );
        return { sent: false };
      }

      const data = (await response.json().catch(() => ({}))) as {
        messageId?: string;
      };
      this.logger.log(`Sent email "${options.subject}" to ${recipient.email}`);
      return { sent: true, messageId: data.messageId };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown network error';
      this.logger.error(
        `Failed to send email "${options.subject}" to ${recipient.email}: ${msg}`,
      );
      return { sent: false };
    }
  }
}
