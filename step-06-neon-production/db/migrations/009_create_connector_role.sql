-- Migration 009: Create least-privilege connector role for step-06
-- This role is used by the Worker via Hyperdrive.
-- It can read and write business rows but CANNOT change schema and has NO BYPASSRLS.
-- Created via SQL (not Neon console/API) to avoid automatic neon_superuser membership.

CREATE ROLE connector_step06 WITH LOGIN NOINHERIT NOBYPASSRLS;

-- Grant usage on public schema
GRANT USAGE ON SCHEMA public TO connector_step06;

-- Grant DML on all current and future business tables
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO connector_step06;

-- Ensure future tables also get these grants
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO connector_step06;

-- Explicitly revoke DDL and TRUNCATE (defense in depth)
REVOKE CREATE ON SCHEMA public FROM connector_step06;
REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public FROM connector_step06;

-- Test: this query must return 'f' (false) for rolbypassrls
-- SELECT rolbypassrls FROM pg_roles WHERE rolname = 'connector_step06';