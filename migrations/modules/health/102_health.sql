-- Migration 102: the health section (modules/health). The final shape of the
-- tables Life OS grew over several migrations: the linked Xiaomi account, the
-- sync journal, the cloud records as they arrived (mi.*), the normalized model
-- (health.*) with the views the reads use, and the girths measured by hand.

CREATE TABLE IF NOT EXISTS mi_accounts (
    owner_id          uuid        PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    -- One Xiaomi account links to one user.
    xiaomi_user_id    text        NOT NULL UNIQUE,
    pass_token_sealed text        NOT NULL,  -- base64(crypto_secretbox_easy(...))
    nonce             text        NOT NULL,  -- base64, 24 bytes
    region            text        NOT NULL DEFAULT 'cn',
    -- false while no region returned data for the account: the profile then
    -- offers a region selector.
    region_detected   boolean     NOT NULL DEFAULT true,
    -- reauth_required: Xiaomi refused the stored token, the user links again.
    status            text        NOT NULL DEFAULT 'ok' CHECK (status IN ('ok', 'reauth_required')),
    linked_at         timestamptz NOT NULL DEFAULT now(),
    rotated_at        timestamptz NOT NULL DEFAULT now(),
    last_ok_at        timestamptz,
    last_error        text
);

COMMENT ON TABLE mi_accounts IS
    'Xiaomi account of a user: sealed passToken (rotated by Xiaomi on login), region and link status.';

CREATE TABLE IF NOT EXISTS sync_runs (
    id              bigserial   PRIMARY KEY,
    xiaomi_user_id  text        NOT NULL DEFAULT '',
    started_at      timestamptz NOT NULL DEFAULT now(),
    heartbeat_at    timestamptz,
    finished_at     timestamptz,
    status          text        NOT NULL DEFAULT 'running',
    requested_start date,
    requested_end   date,
    data_types      text[]      NOT NULL DEFAULT '{}',
    result          jsonb       NOT NULL DEFAULT '{}'
);
-- One running run per account.
CREATE UNIQUE INDEX IF NOT EXISTS one_running_sync_run_per_account
    ON sync_runs (xiaomi_user_id) WHERE status = 'running';
CREATE INDEX IF NOT EXISTS idx_sync_runs_account ON sync_runs (xiaomi_user_id, id DESC);

CREATE TABLE IF NOT EXISTS sync_state (
    xiaomi_user_id text        NOT NULL,
    data_type      text        NOT NULL,
    last_sync_at   timestamptz,
    records_count  bigint      NOT NULL DEFAULT 0,
    PRIMARY KEY (xiaomi_user_id, data_type)
);

CREATE SCHEMA IF NOT EXISTS mi;
CREATE SCHEMA IF NOT EXISTS health;

-- The cloud's records as they arrived. `health` can be rebuilt from them.
CREATE TABLE IF NOT EXISTS mi.raw_record (
    account_id  text        NOT NULL,
    stream      text        NOT NULL,  -- the data key asked for: steps, sleep, sleep_report, sport, ...
    record_id   text        NOT NULL,  -- sid|key|time, see RawRepository
    record_time bigint,                -- the record's epoch seconds, NULL when it has none
    record      jsonb       NOT NULL,
    fetched_at  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, stream, record_id)
);
CREATE INDEX IF NOT EXISTS idx_raw_record_time ON mi.raw_record (account_id, stream, record_time);

-- One external account the data came from. owner_id is the user who linked it
-- last: their history stays in one piece when they link another account.
CREATE TABLE IF NOT EXISTS health.source (
    id                 serial  PRIMARY KEY,
    provider           text    NOT NULL DEFAULT 'mi_fitness',
    external_account   text    NOT NULL,
    owner_id           uuid    REFERENCES public.users (id) ON DELETE CASCADE,
    UNIQUE (provider, external_account)
);
CREATE INDEX IF NOT EXISTS idx_source_owner ON health.source (owner_id);

-- Point measurements: 1 passive, 2 active, 3 resting heart rate, 4 SpO2, 5 stress.
CREATE TABLE IF NOT EXISTS health.sample (
    source_id integer     NOT NULL REFERENCES health.source (id) ON DELETE CASCADE,
    metric    smallint    NOT NULL CHECK (metric BETWEEN 1 AND 5),
    at        timestamptz NOT NULL,
    value     real        NOT NULL,
    PRIMARY KEY (source_id, metric, at)
);

CREATE TABLE IF NOT EXISTS health.activity_day (
    source_id  integer          NOT NULL REFERENCES health.source (id) ON DELETE CASCADE,
    date       date             NOT NULL,
    steps      integer          NOT NULL DEFAULT 0,
    distance_m double precision,
    active_kcal double precision,
    timezone   text             NOT NULL DEFAULT 'UTC',
    updated_at timestamptz      NOT NULL DEFAULT now(),
    PRIMARY KEY (source_id, date)
);
DROP TRIGGER IF EXISTS activity_day_touch_updated_at ON health.activity_day;
CREATE TRIGGER activity_day_touch_updated_at
    BEFORE UPDATE ON health.activity_day
    FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE IF NOT EXISTS health.sleep (
    id               bigserial   PRIMARY KEY,
    source_id        integer     NOT NULL REFERENCES health.source (id) ON DELETE CASCADE,
    external_id      text        NOT NULL,
    start_at         timestamptz NOT NULL,
    end_at           timestamptz NOT NULL,
    duration_minutes integer     NOT NULL,
    asleep_minutes   integer     NOT NULL,
    awake_minutes    integer     NOT NULL,
    score            integer,
    score_source     text,
    is_nap           boolean     NOT NULL DEFAULT false,
    timezone         text        NOT NULL DEFAULT 'UTC',
    UNIQUE (source_id, external_id)
);
CREATE INDEX IF NOT EXISTS idx_health_sleep_end ON health.sleep (source_id, end_at);

CREATE TABLE IF NOT EXISTS health.sleep_stage (
    sleep_id bigint      NOT NULL REFERENCES health.sleep (id) ON DELETE CASCADE,
    position integer     NOT NULL,
    stage    text        NOT NULL,
    minutes  integer     NOT NULL,
    start_at timestamptz,  -- NULL for rows copied from sleep_sessions, which never kept it
    PRIMARY KEY (sleep_id, position)
);

CREATE TABLE IF NOT EXISTS health.body (
    source_id             integer          NOT NULL REFERENCES health.source (id) ON DELETE CASCADE,
    at                    timestamptz      NOT NULL,
    weight_kg             double precision NOT NULL,
    bmi                   double precision,
    body_fat_pct          double precision,
    muscle_mass_kg        double precision,
    water_pct             double precision,
    bone_mass_kg          double precision,
    visceral_fat_score    integer,
    basal_metabolism_kcal integer,
    metabolic_age         integer,
    PRIMARY KEY (source_id, at)
);

CREATE TABLE IF NOT EXISTS health.workout (
    source_id           integer     NOT NULL REFERENCES health.source (id) ON DELETE CASCADE,
    external_id         text        NOT NULL,
    activity_type       text        NOT NULL,
    start_at            timestamptz NOT NULL,
    end_at              timestamptz NOT NULL,
    duration_minutes    integer     NOT NULL,
    distance_m          double precision,
    calories_kcal       double precision,
    avg_heart_rate_bpm  integer,
    max_heart_rate_bpm  integer,
    avg_pace_sec_per_km double precision,
    max_pace_sec_per_km double precision,
    total_steps         integer,
    PRIMARY KEY (source_id, external_id)
);
CREATE INDEX IF NOT EXISTS idx_health_workout_start ON health.workout (source_id, start_at);

CREATE TABLE IF NOT EXISTS health.rhythm_event (
    source_id        integer     NOT NULL REFERENCES health.source (id) ON DELETE CASCADE,
    external_id      text        NOT NULL,
    start_at         timestamptz NOT NULL,
    end_at           timestamptz NOT NULL,
    duration_seconds integer,
    PRIMARY KEY (source_id, external_id)
);

-- The source of an account, created on first use.
CREATE OR REPLACE FUNCTION health.source_of(p_account text) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE
    found_id integer;
BEGIN
    SELECT id INTO found_id FROM health.source WHERE provider = 'mi_fitness' AND external_account = p_account;
    IF found_id IS NULL THEN
        INSERT INTO health.source (external_account, owner_id)
        VALUES (p_account, (SELECT owner_id FROM public.mi_accounts WHERE xiaomi_user_id = p_account))
        ON CONFLICT (provider, external_account) DO NOTHING;
        SELECT id INTO found_id FROM health.source WHERE provider = 'mi_fitness' AND external_account = p_account;
    END IF;
    RETURN found_id;
END $$;

-- A linked account's data belongs to the user who links it.
CREATE OR REPLACE FUNCTION health.claim_source() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    UPDATE health.source SET owner_id = NEW.owner_id
    WHERE provider = 'mi_fitness' AND external_account = NEW.xiaomi_user_id AND owner_id IS DISTINCT FROM NEW.owner_id;
    RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS mi_accounts_claim_health_source ON public.mi_accounts;
CREATE TRIGGER mi_accounts_claim_health_source
    AFTER INSERT OR UPDATE ON public.mi_accounts
    FOR EACH ROW EXECUTE FUNCTION health.claim_source();

-- Raw records and the sync journal are keyed by the Xiaomi account, which a
-- user's deletion does not reach: they go with the source that does cascade.
CREATE OR REPLACE FUNCTION health.drop_account_rows() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    DELETE FROM mi.raw_record WHERE account_id = OLD.external_account;
    DELETE FROM public.sync_runs WHERE xiaomi_user_id = OLD.external_account;
    DELETE FROM public.sync_state WHERE xiaomi_user_id = OLD.external_account;
    RETURN OLD;
END $$;
DROP TRIGGER IF EXISTS source_drop_account_rows ON health.source;
CREATE TRIGGER source_drop_account_rows
    AFTER DELETE ON health.source
    FOR EACH ROW EXECUTE FUNCTION health.drop_account_rows();

-- Reads are by Xiaomi account: a source answers to the account its owner has
-- linked now, so the history stays in one piece after linking another one.
CREATE OR REPLACE VIEW health.account AS
SELECT s.id AS source_id, COALESCE(m.xiaomi_user_id, s.external_account) AS user_id
FROM health.source s
LEFT JOIN public.mi_accounts m ON m.owner_id = s.owner_id
WHERE s.provider = 'mi_fitness';

CREATE OR REPLACE VIEW health.daily_activity AS
SELECT a.user_id, d.date, sum(d.steps)::integer AS steps, sum(d.distance_m) AS distance_m,
       sum(d.active_kcal) AS active_kcal, max(d.timezone) AS timezone
FROM health.activity_day d JOIN health.account a USING (source_id)
GROUP BY a.user_id, d.date;

CREATE OR REPLACE VIEW health.sleep_sessions AS
SELECT a.user_id, s.external_id AS sleep_id, s.start_at, s.end_at, s.duration_minutes,
       s.asleep_minutes AS time_asleep_minutes, s.awake_minutes AS time_awake_minutes,
       s.score AS sleep_score, s.score_source AS sleep_score_source, s.is_nap, s.timezone,
       COALESCE((SELECT jsonb_agg(jsonb_build_object('stage', g.stage, 'minutes', g.minutes) ORDER BY g.position)
                 FROM health.sleep_stage g WHERE g.sleep_id = s.id), '[]'::jsonb) AS stages
FROM health.sleep s JOIN health.account a USING (source_id);

CREATE OR REPLACE VIEW health.heart_rate_samples AS
SELECT a.user_id, s.at AS "timestamp", s.value::integer AS bpm,
       CASE s.metric WHEN 1 THEN 'passive' WHEN 2 THEN 'active' ELSE 'resting' END AS sample_type
FROM health.sample s JOIN health.account a USING (source_id)
WHERE s.metric IN (1, 2, 3);

CREATE OR REPLACE VIEW health.spo2_samples AS
SELECT a.user_id, s.at AS "timestamp", s.value::integer AS spo2_pct
FROM health.sample s JOIN health.account a USING (source_id)
WHERE s.metric = 4;

CREATE OR REPLACE VIEW health.stress_samples AS
SELECT a.user_id, s.at AS "timestamp", s.value::integer AS stress_score,
       CASE WHEN s.value < 30 THEN 'low' WHEN s.value < 60 THEN 'medium' ELSE 'high' END AS level
FROM health.sample s JOIN health.account a USING (source_id)
WHERE s.metric = 5;

CREATE OR REPLACE VIEW health.body_measurements AS
SELECT a.user_id, b.at AS "timestamp", b.weight_kg, b.bmi, b.body_fat_pct, b.muscle_mass_kg, b.water_pct,
       b.bone_mass_kg, b.visceral_fat_score, b.basal_metabolism_kcal, b.metabolic_age
FROM health.body b JOIN health.account a USING (source_id);

CREATE OR REPLACE VIEW health.workouts AS
SELECT a.user_id, w.external_id AS workout_id, w.activity_type, w.start_at, w.end_at, w.duration_minutes,
       w.distance_m, w.calories_kcal, w.avg_heart_rate_bpm, w.max_heart_rate_bpm, w.avg_pace_sec_per_km,
       w.max_pace_sec_per_km, w.total_steps
FROM health.workout w JOIN health.account a USING (source_id);

CREATE OR REPLACE VIEW health.abnormal_heart_beat_events AS
SELECT a.user_id, e.external_id AS event_id, e.start_at, e.end_at, e.duration_seconds
FROM health.rhythm_event e JOIN health.account a USING (source_id);

CREATE TABLE IF NOT EXISTS tape_measurements (
    id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id   uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    date       date        NOT NULL,
    waist_cm   numeric     CHECK (waist_cm > 0 AND waist_cm < 400),
    chest_cm   numeric     CHECK (chest_cm > 0 AND chest_cm < 400),
    hips_cm    numeric     CHECK (hips_cm > 0 AND hips_cm < 400),
    neck_cm    numeric     CHECK (neck_cm > 0 AND neck_cm < 400),
    arm_cm     numeric     CHECK (arm_cm > 0 AND arm_cm < 400),
    thigh_cm   numeric     CHECK (thigh_cm > 0 AND thigh_cm < 400),
    note       text        NOT NULL DEFAULT '' CHECK (length(note) <= 500),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK (num_nonnulls(waist_cm, chest_cm, hips_cm, neck_cm, arm_cm, thigh_cm) > 0)
);
CREATE INDEX IF NOT EXISTS idx_tape_owner_date ON tape_measurements (owner_id, date DESC);
DROP TRIGGER IF EXISTS tape_measurements_touch_updated_at ON tape_measurements;
CREATE TRIGGER tape_measurements_touch_updated_at
    BEFORE UPDATE ON tape_measurements
    FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- The health permission (0x08, modules/health/Permission.hpp) for the roles that
-- exist. The administrator role (0x40000000) passes any check already.
UPDATE roles SET permissions = permissions | 8 WHERE permissions & 1073741824 = 0;
