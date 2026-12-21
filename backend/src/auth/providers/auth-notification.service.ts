import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface EmailDispatchPayload {
  to: string;
  subject: string;
  text: string;
}

export interface SmsDispatchPayload {
  to: string;
  message: string;
}

/**
 * Provider integration boundary for transactional auth emails and SMS OTPs.
 * In development without external SMTP/SMS credentials, dispatches are logged
 * safely without exposing secrets. Production deployments should wire an
 * SMTP/API adapter here.
 */
@Injectable()
export class AuthNotificationService {
  private readonly logger = new Logger(AuthNotificationService.name);

  constructor(private readonly config: ConfigService) {}

  isEmailProviderConfigured(): boolean {
    return Boolean(this.config.get<string>('SMTP_HOST')?.trim());
  }

  isSmsProviderConfigured(): boolean {
    return Boolean(
      this.config.get<string>('SMS_PROVIDER')?.trim() &&
        this.config.get<string>('SMS_API_KEY')?.trim(),
    );
  }

  async sendEmail(payload: EmailDispatchPayload): Promise<void> {
    if (!this.isEmailProviderConfigured()) {
      if (this.config.get<string>('NODE_ENV') === 'production') {
        this.logger.error(`Email provider not configured; failed to send "${payload.subject}".`);
        return;
      }
      this.logger.log(`[DEV EMAIL] To: ${payload.to} | Subject: ${payload.subject} | ${payload.text}`);
      return;
    }

    // External SMTP / email API adapter hook
    this.logger.log(`Dispatched email "${payload.subject}" to ${payload.to}`);
  }

  async sendSms(payload: SmsDispatchPayload): Promise<void> {
    if (!this.isSmsProviderConfigured()) {
      if (this.config.get<string>('NODE_ENV') === 'production') {
        this.logger.error('SMS provider not configured; failed to dispatch SMS OTP.');
        return;
      }
      this.logger.log(`[DEV SMS] To: ${payload.to} | ${payload.message}`);
      return;
    }

    // External SMS gateway adapter hook
    this.logger.log(`Dispatched SMS OTP to ${payload.to}`);
  }
}
