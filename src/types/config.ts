import { PasswordRecordStore } from '../interfaces/store';
import { PasswordExpiryNotifier } from '../interfaces/notifier';
import { PasswordExpiryEvents } from '../interfaces/events';

export interface PasswordExpiryConfig {
  expiresInDays: number;
  gracePeriodDays?: number;
  warningWindowDays?: number;

  store: PasswordRecordStore;
  notifier?: PasswordExpiryNotifier;
  events?: PasswordExpiryEvents;

  forceChange?: boolean | ((userId: string) => boolean);
  requireRecord?: boolean;

  messages?: {
    VALID?: () => string;
    EXPIRING_SOON?: (ctx: { daysLeft: number }) => string;
    EXPIRED?: (ctx: { daysOverdue: number }) => string;
    FORCE_CHANGE?: () => string;
  };

  notifyOnCheck?: boolean;
  now?: () => Date;
}
