import { PasswordRecord } from '../types/record';

export interface PasswordRecordStore {
  get(userId: string): Promise<PasswordRecord | null>;
  update(
    userId: string,
    record: Partial<PasswordRecord>
  ): Promise<void>;
}
