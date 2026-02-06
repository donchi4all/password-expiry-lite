import { PasswordStatus } from '../core/status';

export interface PasswordCheckResult {
  userId: string;
  status: PasswordStatus;
  shouldBlock: boolean;
  message: string;
  daysLeft?: number;
  daysOverdue?: number;
  graceRemainingDays?: number;
  expiresAt?: Date;
}
