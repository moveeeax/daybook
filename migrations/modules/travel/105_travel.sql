-- The travel module: trips with their plan, contacts and moments, border
-- crossings, day-counting rules and document expiry. Rows carry owner_id; a
-- trigger on users removes a user's rows with the account.

CREATE TABLE IF NOT EXISTS travel_settings (
    owner_id uuid PRIMARY KEY,
    home_country text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT travel_settings_home_country_check CHECK ((home_country ~ '^[A-Z]{2}$'::text))
);

CREATE TABLE IF NOT EXISTS travel_trips (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    owner_id uuid NOT NULL,
    name text NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    countries text[] DEFAULT '{}'::text[] NOT NULL,
    note text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    purpose text,
    booked_amount numeric(24,8),
    booked_currency text,
    CONSTRAINT travel_trips_booked_amount_check CHECK ((booked_amount >= (0)::numeric)),
    CONSTRAINT travel_trips_booked_currency_check CHECK ((booked_currency ~ '^[A-Z]{3,10}$'::text)),
    CONSTRAINT travel_trips_booked_pair CHECK (((booked_amount IS NULL) = (booked_currency IS NULL))),
    CONSTRAINT travel_trips_check CHECK ((end_date >= start_date)),
    CONSTRAINT travel_trips_name_check CHECK (((length(name) >= 1) AND (length(name) <= 120))),
    CONSTRAINT travel_trips_note_check CHECK ((length(note) <= 2000)),
    CONSTRAINT travel_trips_purpose_check CHECK ((purpose = ANY (ARRAY['leisure'::text, 'business'::text, 'family'::text, 'relocation'::text, 'other'::text])))
);

CREATE TABLE IF NOT EXISTS travel_trip_items (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    owner_id uuid NOT NULL,
    trip_id uuid NOT NULL REFERENCES travel_trips (id) ON DELETE CASCADE,
    kind text NOT NULL,
    date date NOT NULL,
    "time" time without time zone,
    title text NOT NULL,
    reference text DEFAULT ''::text NOT NULL,
    link text DEFAULT ''::text NOT NULL,
    note text DEFAULT ''::text NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    no_crossing boolean DEFAULT false NOT NULL,
    end_date date,
    CONSTRAINT travel_trip_items_end_date_stay CHECK (((end_date IS NULL) OR ((kind = 'stay'::text) AND (end_date >= date)))),
    CONSTRAINT travel_trip_items_kind_check CHECK ((kind = ANY (ARRAY['flight'::text, 'stay'::text, 'booking'::text, 'note'::text]))),
    CONSTRAINT travel_trip_items_link_check CHECK ((length(link) <= 500)),
    CONSTRAINT travel_trip_items_note_check CHECK ((length(note) <= 1000)),
    CONSTRAINT travel_trip_items_reference_check CHECK ((length(reference) <= 80)),
    CONSTRAINT travel_trip_items_title_check CHECK (((length(title) >= 1) AND (length(title) <= 200)))
);

CREATE TABLE IF NOT EXISTS travel_trip_contacts (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    owner_id uuid NOT NULL,
    trip_id uuid NOT NULL REFERENCES travel_trips (id) ON DELETE CASCADE,
    name text NOT NULL,
    role text DEFAULT ''::text NOT NULL,
    phone text DEFAULT ''::text NOT NULL,
    email text DEFAULT ''::text NOT NULL,
    link text DEFAULT ''::text NOT NULL,
    note text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT travel_trip_contacts_email_check CHECK ((length(email) <= 200)),
    CONSTRAINT travel_trip_contacts_link_check CHECK ((length(link) <= 500)),
    CONSTRAINT travel_trip_contacts_name_check CHECK (((length(name) >= 1) AND (length(name) <= 120))),
    CONSTRAINT travel_trip_contacts_note_check CHECK ((length(note) <= 500)),
    CONSTRAINT travel_trip_contacts_phone_check CHECK ((length(phone) <= 40)),
    CONSTRAINT travel_trip_contacts_role_check CHECK ((length(role) <= 80))
);

CREATE TABLE IF NOT EXISTS travel_trip_moments (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    owner_id uuid NOT NULL,
    trip_id uuid NOT NULL REFERENCES travel_trips (id) ON DELETE CASCADE,
    date date NOT NULL,
    text text NOT NULL,
    place text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT travel_trip_moments_place_check CHECK ((length(place) <= 120)),
    CONSTRAINT travel_trip_moments_text_check CHECK (((length(text) >= 1) AND (length(text) <= 2000)))
);

CREATE TABLE IF NOT EXISTS travel_crossings (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    owner_id uuid NOT NULL,
    date date NOT NULL,
    from_country text NOT NULL,
    to_country text NOT NULL,
    "time" time without time zone,
    place text DEFAULT ''::text NOT NULL,
    note text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT travel_crossings_check CHECK ((from_country <> to_country)),
    CONSTRAINT travel_crossings_from_country_check CHECK ((from_country ~ '^[A-Z]{2}$'::text)),
    CONSTRAINT travel_crossings_note_check CHECK ((length(note) <= 500)),
    CONSTRAINT travel_crossings_place_check CHECK ((length(place) <= 120)),
    CONSTRAINT travel_crossings_to_country_check CHECK ((to_country ~ '^[A-Z]{2}$'::text))
);

CREATE TABLE IF NOT EXISTS travel_rules (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    owner_id uuid NOT NULL,
    name text NOT NULL,
    countries text[] NOT NULL,
    window_kind text NOT NULL,
    window_days integer,
    threshold_days integer NOT NULL,
    threshold_kind text NOT NULL,
    count_crossing_days boolean DEFAULT true NOT NULL,
    source text DEFAULT ''::text NOT NULL,
    "position" integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT travel_rules_check CHECK (((window_kind = 'rolling_days'::text) = (window_days IS NOT NULL))),
    CONSTRAINT travel_rules_countries_check CHECK (((cardinality(countries) >= 1) AND (cardinality(countries) <= 60))),
    CONSTRAINT travel_rules_name_check CHECK (((length(name) >= 1) AND (length(name) <= 80))),
    CONSTRAINT travel_rules_source_check CHECK ((length(source) <= 600)),
    CONSTRAINT travel_rules_threshold_days_check CHECK (((threshold_days >= 1) AND (threshold_days <= 3650))),
    CONSTRAINT travel_rules_threshold_kind_check CHECK ((threshold_kind = ANY (ARRAY['at_most'::text, 'over'::text]))),
    CONSTRAINT travel_rules_window_days_check CHECK (((window_days >= 1) AND (window_days <= 3650))),
    CONSTRAINT travel_rules_window_kind_check CHECK ((window_kind = ANY (ARRAY['rolling_days'::text, 'rolling_12_months_in_year'::text, 'calendar_year'::text, 'since_last_entry'::text])))
);

CREATE TABLE IF NOT EXISTS travel_documents (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    owner_id uuid NOT NULL,
    holder text NOT NULL,
    kind text NOT NULL,
    number text DEFAULT ''::text NOT NULL,
    valid_until date NOT NULL,
    note text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT travel_documents_holder_check CHECK (((length(holder) >= 1) AND (length(holder) <= 80))),
    CONSTRAINT travel_documents_kind_check CHECK ((kind = ANY (ARRAY['passport'::text, 'visa'::text, 'insurance'::text, 'other'::text]))),
    CONSTRAINT travel_documents_note_check CHECK ((length(note) <= 500)),
    CONSTRAINT travel_documents_number_check CHECK ((length(number) <= 60))
);

CREATE INDEX IF NOT EXISTS travel_crossings_owner_date ON travel_crossings (owner_id, date, "time");
CREATE INDEX IF NOT EXISTS travel_documents_owner ON travel_documents (owner_id, valid_until);
CREATE INDEX IF NOT EXISTS travel_rules_owner ON travel_rules (owner_id, "position");
CREATE INDEX IF NOT EXISTS travel_trip_contacts_trip ON travel_trip_contacts (trip_id, name);
CREATE INDEX IF NOT EXISTS travel_trip_items_trip ON travel_trip_items (trip_id, date, "time");
CREATE INDEX IF NOT EXISTS travel_trip_moments_trip ON travel_trip_moments (trip_id, date);
CREATE INDEX IF NOT EXISTS travel_trips_owner_start ON travel_trips (owner_id, start_date);

DROP TRIGGER IF EXISTS travel_settings_touch_updated_at ON travel_settings;
CREATE TRIGGER travel_settings_touch_updated_at BEFORE UPDATE ON travel_settings
    FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

DROP TRIGGER IF EXISTS travel_trips_touch_updated_at ON travel_trips;
CREATE TRIGGER travel_trips_touch_updated_at BEFORE UPDATE ON travel_trips
    FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

CREATE OR REPLACE FUNCTION travel_drop_owner_rows() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    DELETE FROM travel_trips WHERE owner_id = OLD.id;
    DELETE FROM travel_crossings WHERE owner_id = OLD.id;
    DELETE FROM travel_rules WHERE owner_id = OLD.id;
    DELETE FROM travel_settings WHERE owner_id = OLD.id;
    DELETE FROM travel_documents WHERE owner_id = OLD.id;
    RETURN OLD;
END $$;
DROP TRIGGER IF EXISTS users_drop_travel ON users;
CREATE TRIGGER users_drop_travel AFTER DELETE ON users
    FOR EACH ROW EXECUTE FUNCTION travel_drop_owner_rows();

-- The travel permission (0x40, modules/travel/Permission.hpp) for the roles that
-- exist. The administrator role (0x40000000) passes any check already.
UPDATE roles SET permissions = permissions | 64 WHERE permissions & 1073741824 = 0;
