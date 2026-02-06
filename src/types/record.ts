export interface PasswordRecord {
  userId: string;
  changedAt: Date;
  expiresAt: Date;
  forceChange: boolean;
  lastNotifiedAt?: Date;
  lastNotifiedStatus?: 'EXPIRING_SOON' | 'EXPIRED' | 'FORCE_CHANGE';
}
