import { PasswordStatus } from '../core/status';

export interface PasswordExpiryNotifier {
  onExpiringSoon(payload: {
    userId: string;
    status: PasswordStatus;
    message: string;
    daysLeft: number;
    expiresAt: Date;
  }): Promise<void>;

  onExpired(payload: {
    userId: string;
    status: PasswordStatus;
    message: string;
    daysOverdue: number;
    expiresAt: Date;
  }): Promise<void>;

  onForcedChange(payload: {
    userId: string;
    status: PasswordStatus;
    message: string;
  }): Promise<void>;
}
