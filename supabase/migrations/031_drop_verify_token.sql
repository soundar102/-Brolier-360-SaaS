-- Migration: Drop deprecated `verify_token` from `whatsapp_config`
-- We are migrating to a SaaS global webhook model, and `verify_token`
-- is now configured centrally via the `META_WEBHOOK_VERIFY_TOKEN` env var.
-- The `pin` was never stored in the database, so it does not need dropping.

ALTER TABLE whatsapp_config DROP COLUMN IF EXISTS verify_token;
