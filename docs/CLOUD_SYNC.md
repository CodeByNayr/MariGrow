# Optional cloud sync (future, not built)

- Local-only stays the default. No account is needed to use the calculator.
- Accounts are opt-in. Never collect banking credentials.
- Encrypt on the device (AES-GCM) before upload; the server stores ciphertext only.
- Recovery: a user-held recovery key. A password reset alone cannot decrypt data.
- Sync the backup format (`formatVersion`), with a revision number to detect conflicts.
- Provide "delete cloud copy" and "delete account" separately from clearing local data.
