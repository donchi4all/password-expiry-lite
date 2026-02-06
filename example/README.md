# Example App

This example simulates an existing application that plugs in `password-expiry-lite` without changing the rest of the login flow.

## Run Locally
This example is a standalone app with its own `package.json`.
```bash
cd example
npm install
npm run build
npm start
```

## What To Expect
- `alice` logs in successfully with a valid password.
- `bruno` is blocked because the password is expired.
- `carla` is blocked because a forced change is required.

Notifications are printed to the console via the notifier adapter.

## Adapting To A Real Database
Replace `InMemoryPasswordStore` with your database adapter:
- `get(userId)` should return the password record for the user.
- `update(userId, record)` should upsert the record.

You can reuse `PasswordExpiry` as-is; only the store adapter changes.
