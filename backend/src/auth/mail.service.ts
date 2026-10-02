import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
@Injectable()
export class MailService {
  constructor(private readonly config: ConfigService) {}
  async sendVerification(email: string, code: string) {
    const host = this.config.get<string>('SMTP_HOST');
    const user = this.config.get<string>('SMTP_USER');
    const pass = this.config.get<string>('SMTP_PASSWORD');
    const from = this.config.get<string>('MAIL_FROM');
    if (!host || !user || !pass || !from)
      throw new ServiceUnavailableException(
        'Email delivery is not configured. Please contact the store.',
      );
    const port = Number(this.config.get('SMTP_PORT', 587));
    const transport = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      requireTLS: port !== 465,
      auth: { user, pass },
      connectionTimeout: 10000,
      socketTimeout: 15000,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    try {
      const result = await transport.sendMail({
        from,
        to: email,
        subject: 'Verify your OFFFORM Market email',
        text: `Your verification code is ${code}. It expires in 10 minutes. Do not share this code. If you did not request an account, ignore this email.`,
        html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:32px;color:#142329"><h1>OFFFORM Market</h1><h2>One step to your account.</h2><p>Enter this code to verify your email address:</p><p style="font-size:36px;font-weight:bold;letter-spacing:8px">${code}</p><p>Expires in 10 minutes. Never share this code.</p><p>If you did not request an account, you can ignore this email.</p></div>`,
      });
      if (!result.accepted.length) throw new Error('Recipient rejected');
    } catch {
      throw new ServiceUnavailableException(
        'We could not send the verification email. Please try again shortly.',
      );
    } finally {
      transport.close();
    }
  }
}
