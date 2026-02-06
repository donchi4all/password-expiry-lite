import { PasswordExpiryConfig } from '../types/config';
import { PasswordCheckResult } from '../types/result';
import { PasswordRecord } from '../types/record';
import { PasswordStatus } from './status';

const DAY_MS = 24 * 60 * 60 * 1000;

export class PasswordExpiry {
  private readonly config: PasswordExpiryConfig;

  constructor(config: PasswordExpiryConfig) {
    this.config = config;
  }

  private now(): Date {
    return this.config.now ? this.config.now() : new Date();
  }

  private getMessage(
    status: PasswordStatus,
    ctx: { daysLeft?: number; daysOverdue?: number }
  ): string {
    const messages = this.config.messages;

    switch (status) {
      case 'VALID':
        return messages?.VALID?.() ?? 'Password is valid.';
      case 'EXPIRING_SOON':
        return (
          messages?.EXPIRING_SOON?.({ daysLeft: ctx.daysLeft ?? 0 }) ??
          'Password is expiring soon.'
        );
      case 'EXPIRED':
        return (
          messages?.EXPIRED?.({ daysOverdue: ctx.daysOverdue ?? 0 }) ??
          'Password has expired.'
        );
      case 'FORCE_CHANGE':
        return (
          messages?.FORCE_CHANGE?.() ??
          'Password change is required before login.'
        );
      default:
        return 'Password status unknown.';
    }
  }

  private isForceChange(userId: string, record: PasswordRecord | null): boolean {
    if (record?.forceChange) {
      return true;
    }

    const force = this.config.forceChange;
    if (typeof force === 'function') {
      return force(userId);
    }

    return Boolean(force);
  }

  private shouldNotify(
    record: PasswordRecord | null,
    status: PasswordStatus
  ): boolean {
    if (!record) {
      return true;
    }

    if (!record.lastNotifiedAt || !record.lastNotifiedStatus) {
      return true;
    }

    return record.lastNotifiedStatus !== status;
  }

  async recordPasswordChange(
    userId: string,
    changedAt: Date = this.now()
  ): Promise<PasswordRecord> {
    const expiresAt = new Date(
      changedAt.getTime() + this.config.expiresInDays * DAY_MS
    );

    const record: PasswordRecord = {
      userId,
      changedAt,
      expiresAt,
      forceChange: false,
      lastNotifiedAt: undefined,
      lastNotifiedStatus: undefined,
    };

    await this.config.store.update(userId, record);
    return record;
  }

  async forcePasswordChange(userId: string): Promise<void> {
    await this.config.store.update(userId, { forceChange: true });
  }

  async check(userId: string): Promise<PasswordCheckResult> {
    if (!userId || !userId.trim()) {
      return {
        userId,
        status: 'FORCE_CHANGE',
        shouldBlock: true,
        message: 'User id is required for password validation.',
      };
    }

    const record = await this.config.store.get(userId);

    if (!record) {
      // When no record exists, we either allow login (default) or force a reset.
      const forceChange = this.isForceChange(userId, record);

      if (this.config.requireRecord || forceChange) {
        const status: PasswordStatus = 'FORCE_CHANGE';
        const result: PasswordCheckResult = {
          userId,
          status,
          shouldBlock: true,
          message: this.getMessage(status, {}),
        };

        await this.emitEvents(userId, status);
        await this.notifyIfConfigured(record, result);
        return result;
      }

      const status: PasswordStatus = 'VALID';
      const result: PasswordCheckResult = {
        userId,
        status,
        shouldBlock: false,
        message: this.getMessage(status, {}),
      };

      await this.emitEvents(userId, status);
      return result;
    }

    // Explicit force-change beats any other evaluation.
    if (this.isForceChange(userId, record)) {
      const status: PasswordStatus = 'FORCE_CHANGE';
      const result: PasswordCheckResult = {
        userId,
        status,
        shouldBlock: true,
        message: this.getMessage(status, {}),
      };

      await this.emitEvents(userId, status);
      await this.notifyIfConfigured(record, result);
      return result;
    }

    const now = this.now();
    const diffMs = record.expiresAt.getTime() - now.getTime();
    const daysLeft = Math.ceil(diffMs / DAY_MS);
    const warningWindowDays = this.config.warningWindowDays ?? 0;
    const gracePeriodDays = this.config.gracePeriodDays ?? 0;

    // Positive diff means the password is still valid.
    if (diffMs > 0) {
      const status: PasswordStatus =
        daysLeft <= warningWindowDays ? 'EXPIRING_SOON' : 'VALID';

      const result: PasswordCheckResult = {
        userId,
        status,
        shouldBlock: false,
        message: this.getMessage(status, { daysLeft }),
        daysLeft,
        expiresAt: record.expiresAt,
      };

      await this.emitEvents(userId, status);
      await this.notifyIfConfigured(record, result);
      return result;
    }

    const daysOverdue = Math.ceil(Math.abs(diffMs) / DAY_MS);
    // Grace period allows login after expiry, but should still return EXPIRED.
    const graceRemaining = Math.max(gracePeriodDays - daysOverdue, 0);
    const shouldBlock = daysOverdue > gracePeriodDays;
    const status: PasswordStatus = 'EXPIRED';

    const result: PasswordCheckResult = {
      userId,
      status,
      shouldBlock,
      message: this.getMessage(status, { daysOverdue }),
      daysOverdue,
      graceRemainingDays: graceRemaining,
      expiresAt: record.expiresAt,
    };

    await this.emitEvents(userId, status);
    await this.notifyIfConfigured(record, result);
    return result;
  }

  private async notifyIfConfigured(
    record: PasswordRecord | null,
    result: PasswordCheckResult
  ): Promise<void> {
    if (!this.config.notifier || this.config.notifyOnCheck === false) {
      return;
    }

    if (!this.shouldNotify(record, result.status)) {
      return;
    }

    switch (result.status) {
      case 'EXPIRING_SOON':
        if (result.daysLeft === undefined || !result.expiresAt) {
          return;
        }
        await this.config.notifier.onExpiringSoon({
          userId: result.userId,
          status: result.status,
          message: result.message,
          daysLeft: result.daysLeft,
          expiresAt: result.expiresAt,
        });
        break;
      case 'EXPIRED':
        if (result.daysOverdue === undefined || !result.expiresAt) {
          return;
        }
        await this.config.notifier.onExpired({
          userId: result.userId,
          status: result.status,
          message: result.message,
          daysOverdue: result.daysOverdue,
          expiresAt: result.expiresAt,
        });
        break;
      case 'FORCE_CHANGE':
        await this.config.notifier.onForcedChange({
          userId: result.userId,
          status: result.status,
          message: result.message,
        });
        break;
      default:
        return;
    }

    if (record) {
      await this.config.store.update(record.userId, {
        lastNotifiedAt: this.now(),
        lastNotifiedStatus: result.status,
      });
    }
  }

  private async emitEvents(
    userId: string,
    status: PasswordStatus
  ): Promise<void> {
    if (!this.config.events) {
      return;
    }

    const at = this.now();
    if (status === 'EXPIRED') {
      this.config.events.onExpired?.({ userId, at });
    }

    if (status === 'FORCE_CHANGE') {
      this.config.events.onForcedChange?.({ userId, at });
    }

    if (status === 'VALID' || status === 'EXPIRING_SOON') {
      this.config.events.onValidated?.({ userId, at });
    }
  }
}
