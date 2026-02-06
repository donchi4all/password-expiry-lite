export interface PasswordExpiryEvents {
  onExpired?(payload: { userId: string; at: Date }): void;
  onForcedChange?(payload: { userId: string; at: Date }): void;
  onValidated?(payload: { userId: string; at: Date }): void;
}
