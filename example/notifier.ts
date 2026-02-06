import { PasswordExpiryNotifier, PasswordStatus } from 'password-expiry-lite';

// Console-based notifier that mimics email/SMS dispatch.
export class ConsoleNotifier implements PasswordExpiryNotifier {
  async onExpiringSoon(payload: {
    userId: string;
    status: PasswordStatus;
    message: string;
    daysLeft: number;
    expiresAt: Date;
  }): Promise<void> {
    console.log(
      `[notify] user=${payload.userId} status=${payload.status} message="${payload.message}" expiresAt=${payload.expiresAt.toISOString()}`
    );
  }

  async onExpired(payload: {
    userId: string;
    status: PasswordStatus;
    message: string;
    daysOverdue: number;
    expiresAt: Date;
  }): Promise<void> {
    console.log(
      `[notify] user=${payload.userId} status=${payload.status} message="${payload.message}" expiredAt=${payload.expiresAt.toISOString()}`
    );
  }

  async onForcedChange(payload: {
    userId: string;
    status: PasswordStatus;
    message: string;
  }): Promise<void> {
    console.log(
      `[notify] user=${payload.userId} status=${payload.status} message="${payload.message}"`
    );
  }
}
