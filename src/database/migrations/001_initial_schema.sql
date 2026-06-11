-- Migration 001: Initial schema
-- Creates tables: locations, cuisines, restaurants, restaurant_cuisines
-- Plus all indexes described in architecture Section 5.7

-- Enable trigram extension for fuzzy text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ============================================================
-- TABLE: locations
-- ============================================================
CREATE TABLE IF NOT EXISTS locations (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name_normalized TEXT        NOT NULL,
  display_name    TEXT        NOT NULL,
  city            TEXT        NOT NULL DEFAULT 'Bangalore',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT locations_name_normalized_city_unique UNIQUE (name_normalized, city)
);

-- ============================================================
-- TABLE: cuisines
-- ============================================================
CREATE TABLE IF NOT EXISTS cuisines (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name_normalized TEXT        NOT NULL,
  display_name    TEXT        NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT cuisines_name_normalized_unique UNIQUE (name_normalized)
);

-- ============================================================
-- TABLE: restaurants
-- ============================================================
CREATE TABLE IF NOT EXISTS restaurants (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name            TEXT        NOT NULL,
  location_id     UUID        NOT NULL REFERENCES locations(id) ON DELETE RESTRICT,
  rating          NUMERIC(3,1)
                    CHECK (rating IS NULL OR (rating >= 0 AND rating <= 5)),
  votes           INTEGER     NOT NULL DEFAULT 0 CHECK (votes >= 0),
  cost_for_two    INTEGER     CHECK (cost_for_two IS NULL OR cost_for_two > 0),
  cost_min        INTEGER     CHECK (cost_min IS NULL OR cost_min > 0),
  cost_max        INTEGER     CHECK (cost_max IS NULL OR cost_max > 0),
  rest_type       TEXT,
  dish_liked      TEXT,
  online_order    BOOLEAN     NOT NULL DEFAULT FALSE,
  book_table      BOOLEAN     NOT NULL DEFAULT FALSE,
  address         TEXT,
  phone           TEXT,
  url             TEXT,
  listed_in_type  TEXT,
  listed_in_city  TEXT,
  reviews_raw     TEXT,
  menu_raw        TEXT,
  ingested_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT restaurants_cost_range_valid
    CHECK (cost_min IS NULL OR cost_max IS NULL OR cost_min <= cost_max)
);

-- ============================================================
-- TABLE: restaurant_cuisines  (junction)
-- ============================================================
CREATE TABLE IF NOT EXISTS restaurant_cuisines (
  restaurant_id  UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  cuisine_id     UUID NOT NULL REFERENCES cuisines(id)    ON DELETE CASCADE,

  PRIMARY KEY (restaurant_id, cuisine_id)
);

-- ============================================================
-- INDEXES  (architecture §5.7)
-- ============================================================

-- Location lookup (FK + search by normalised name)
CREATE INDEX IF NOT EXISTS idx_restaurants_location_id
  ON restaurants (location_id);

CREATE INDEX IF NOT EXISTS idx_locations_name_normalized
  ON locations USING btree (name_normalized);

-- GIN trigram index for fuzzy location search
CREATE INDEX IF NOT EXISTS idx_locations_name_trgm
  ON locations USING gin (name_normalized gin_trgm_ops);

-- Rating filter + sort (DESC because queries filter by min-rating)
CREATE INDEX IF NOT EXISTS idx_restaurants_rating
  ON restaurants (rating DESC NULLS LAST);

-- Votes sort
CREATE INDEX IF NOT EXISTS idx_restaurants_votes
  ON restaurants (votes DESC);

-- Cuisine join
CREATE INDEX IF NOT EXISTS idx_restaurant_cuisines_cuisine_id
  ON restaurant_cuisines (cuisine_id);

CREATE INDEX IF NOT EXISTS idx_restaurant_cuisines_restaurant_id
  ON restaurant_cuisines (restaurant_id);

-- Cost range filter
CREATE INDEX IF NOT EXISTS idx_restaurants_cost_for_two
  ON restaurants (cost_for_two)
  WHERE cost_for_two IS NOT NULL;

-- Composite: location + rating (most common recommendation query pattern)
CREATE INDEX IF NOT EXISTS idx_restaurants_location_rating
  ON restaurants (location_id, rating DESC NULLS LAST);

-- Restaurant name search (GIN trigram)
CREATE INDEX IF NOT EXISTS idx_restaurants_name_trgm
  ON restaurants USING gin (name gin_trgm_ops);

-- ============================================================
-- TRIGGER: auto-update updated_at on restaurants
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER restaurants_set_updated_at
  BEFORE UPDATE ON restaurants
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
