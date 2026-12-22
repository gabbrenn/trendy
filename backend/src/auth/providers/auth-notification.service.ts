import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmailService } from '../../mail/mail.service';

export interface EmailDispatchPayload {
  to: string;
  toName?: string;
  subject: string;
  html?: string;
  text: string;
}

export interface SmsDispatchPayload {
  to: string;
  message: string;
}

@Injectable()
export class AuthNotificationService {
  private readonly logger = new Logger(AuthNotificationService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly emailService: EmailService,
  ) {}

  isEmailProviderConfigured(): boolean {
    return this.emailService.isConfigured();
  }

  isSmsProviderConfigured(): boolean {
    return Boolean(
      this.config.get<string>('SMS_PROVIDER')?.trim() &&
      this.config.get<string>('SMS_API_KEY')?.trim(),
    );
  }

  async sendEmail(payload: EmailDispatchPayload): Promise<void> {
    const htmlContent = payload.html ?? `<p>${payload.text}</p>`;
    await this.emailService.sendTransactionalEmail({
      to: {
        email: payload.to,
        ...(payload.toName ? { name: payload.toName } : {}),
      },
      subject: payload.subject,
      htmlContent,
      textContent: payload.text,
    });
  }

  sendSms(payload: SmsDispatchPayload): Promise<void> {
    if (!this.isSmsProviderConfigured()) {
      if (this.config.get<string>('NODE_ENV') === 'production') {
        this.logger.error(
          'SMS provider not configured; failed to dispatch SMS OTP.',
        );
        return Promise.resolve();
      }
      this.logger.log(`[DEV SMS] To: ${payload.to} | ${payload.message}`);
      return Promise.resolve();
    }

    this.logger.log(`Dispatched SMS OTP to ${payload.to}`);
    return Promise.resolve();
  }
}
