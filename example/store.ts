import { PasswordRecord, PasswordRecordStore } from 'password-expiry-lite';

// Minimal in-memory adapter that could be replaced by a real DB.
export class InMemoryPasswordStore implements PasswordRecordStore {
  private readonly records = new Map<string, PasswordRecord>();

  async get(userId: string): Promise<PasswordRecord | null> {
    return this.records.get(userId) ?? null;
  }

  async update(userId: string, record: Partial<PasswordRecord>): Promise<void> {
    const existing = this.records.get(userId);

    if (!existing) {
      // Enforce required fields on initial insert to mimic DB constraints.
      if (!record.userId || !record.changedAt || !record.expiresAt) {
        throw new Error(
          'Cannot create a password record without userId, changedAt, and expiresAt.'
        );
      }

      this.records.set(userId, record as PasswordRecord);
      return;
    }

    const updated: PasswordRecord = {
      ...existing,
      ...record,
      userId,
    };

    this.records.set(userId, updated);
  }
}
