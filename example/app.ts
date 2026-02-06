import { PasswordExpiry, PasswordRecord } from 'password-expiry-lite';
import { ConsoleNotifier } from './notifier';
import { InMemoryPasswordStore } from './store';

// Simulated user table for an existing application.
const users = new Map<string, { password: string; role: string }>([
  ['alice', { password: 'correct-horse-battery-staple', role: 'admin' }],
  ['bruno', { password: 'welcome-2020', role: 'employee' }],
  ['carla', { password: 'temp-password', role: 'contractor' }],
]);

// Adapters plug into the existing app without changing its login flow.
const store = new InMemoryPasswordStore();
const notifier = new ConsoleNotifier();

// Expiry engine configuration.
const expiry = new PasswordExpiry({
  expiresInDays: 90,
  gracePeriodDays: 3,
  warningWindowDays: 7,
  notifyOnCheck: true,
  store,
  notifier,
  messages: {
    VALID: () => 'Password is valid.',
    EXPIRING_SOON: ({ daysLeft }) => `Password expires in ${daysLeft} days.`,
    EXPIRED: ({ daysOverdue }) => `Password expired ${daysOverdue} days ago.`,
    FORCE_CHANGE: () => 'Password must be changed before login.',
  },
});

async function seedPasswordRecords(): Promise<void> {
  const now = new Date();

  // Active password record.
  const validRecord: PasswordRecord = {
    userId: 'alice',
    changedAt: new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000),
    expiresAt: new Date(now.getTime() + 70 * 24 * 60 * 60 * 1000),
    forceChange: false,
  };

  // Expired password record.
  const expiredRecord: PasswordRecord = {
    userId: 'bruno',
    changedAt: new Date(now.getTime() - 120 * 24 * 60 * 60 * 1000),
    expiresAt: new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000),
    forceChange: false,
  };

  // Password is still valid but forced change is required.
  const forcedRecord: PasswordRecord = {
    userId: 'carla',
    changedAt: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000),
    expiresAt: new Date(now.getTime() + 80 * 24 * 60 * 60 * 1000),
    forceChange: true,
  };

  await store.update('alice', validRecord);
  await store.update('bruno', expiredRecord);
  await store.update('carla', forcedRecord);
}

async function login(userId: string, password: string): Promise<void> {
  const account = users.get(userId);
  if (!account) {
    throw new Error('Unknown account.');
  }

  // Existing password verification logic remains unchanged.
  if (account.password !== password) {
    throw new Error('Invalid credentials.');
  }

  // Plug-in point: apply password expiry checks after credentials succeed.
  const result = await expiry.check(userId);

  if (result.shouldBlock) {
    throw new Error(result.message);
  }

  console.log(
    `[login] user=${userId} role=${account.role} status=${result.status} message="${result.message}"`
  );
}

async function run(): Promise<void> {
  await seedPasswordRecords();

  const scenarios = [
    { userId: 'alice', password: 'correct-horse-battery-staple' },
    { userId: 'bruno', password: 'welcome-2020' },
    { userId: 'carla', password: 'temp-password' },
  ];

  for (const scenario of scenarios) {
    try {
      await login(scenario.userId, scenario.password);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.log(
        `[blocked] user=${scenario.userId} reason="${message}"`
      );
    }
  }
}

run().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[fatal] ${message}`);
});
