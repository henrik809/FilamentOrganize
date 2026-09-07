-- Filament.organize database schema (SQLite)

CREATE TABLE IF NOT EXISTS filaments (
    id              INTEGER PRIMARY KEY,
    brand           TEXT NOT NULL,
    material        TEXT NOT NULL,          -- e.g. PLA, PETG, ABS, TPU, ASA, Nylon, PC
    color_name      TEXT NOT NULL,
    color_hex       TEXT,                   -- e.g. '#FF5733'
    diameter_mm     REAL NOT NULL DEFAULT 1.75,
    density_g_cm3   REAL,
    nozzle_temp_min INTEGER,
    nozzle_temp_max INTEGER,
    bed_temp_min    INTEGER,
    bed_temp_max    INTEGER,
    purchase_url    TEXT,                   -- link to buy this filament again
    notes           TEXT
);

CREATE TABLE IF NOT EXISTS spools (
    id                    INTEGER PRIMARY KEY,
    filament_id           INTEGER NOT NULL REFERENCES filaments(id),
    spool_weight_empty_g  REAL NOT NULL,     -- tare weight of empty spool
    net_weight_new_g      REAL NOT NULL,     -- filament weight when new
    current_weight_g      REAL NOT NULL,     -- last weigh-in (spool + remaining filament)
    purchase_date         TEXT,              -- ISO 8601 date
    price                 REAL,
    vendor                TEXT,
    opened_date           TEXT,              -- ISO 8601 date
    location              TEXT,
    status                TEXT NOT NULL DEFAULT 'sealed'
                              CHECK (status IN ('sealed', 'in_use', 'empty', 'archived')),
    ams_slot              INTEGER            -- 1-4 if currently loaded into the AMS unit, NULL otherwise
);

CREATE INDEX IF NOT EXISTS idx_filaments_material ON filaments(material);
CREATE INDEX IF NOT EXISTS idx_spools_filament_id ON spools(filament_id);
CREATE INDEX IF NOT EXISTS idx_spools_status ON spools(status);
