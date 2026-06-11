-- Rollback migration 001: drops everything created by 001_initial_schema.sql
-- Order: triggers → junction tables → tables with FK deps → base tables → extensions

DROP TRIGGER IF EXISTS restaurants_set_updated_at ON restaurants;
DROP FUNCTION IF EXISTS set_updated_at();

DROP TABLE IF EXISTS restaurant_cuisines;
DROP TABLE IF EXISTS restaurants;
DROP TABLE IF EXISTS cuisines;
DROP TABLE IF EXISTS locations;

-- Only drop pg_trgm if nothing else in the database uses it.
-- Commented out intentionally — extensions are cluster-scoped and may be
-- needed by other schemas. Un-comment only in isolated test environments.
-- DROP EXTENSION IF EXISTS pg_trgm;
