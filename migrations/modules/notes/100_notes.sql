-- Migration 100: notes, private Markdown notes with the fields of a
-- tarassov.me blog post. Module numbers of Daybook start at 100 so that they do
-- not collide with migrations the template adds later.
--
-- project_id, task_id and deal_id name rows of modules that are not here and
-- have no foreign keys. No BEGIN/COMMIT: the runner wraps the file.

CREATE SCHEMA IF NOT EXISTS notes;

CREATE TABLE IF NOT EXISTS notes.notes (
    id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id      uuid        NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
    slug          text        NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length(slug) <= 120),
    title         text        NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
    summary       text        NOT NULL DEFAULT '' CHECK (length(summary) <= 500),
    body          text        NOT NULL DEFAULT '' CHECK (length(body) <= 200000),
    topic         text        NOT NULL DEFAULT '' CHECK (length(topic) <= 60),
    tags          text[]      NOT NULL DEFAULT '{}' CHECK (cardinality(tags) <= 20),
    status        text        NOT NULL DEFAULT 'private' CHECK (status IN ('private', 'published')),
    date          date,
    project_id    uuid,
    task_id       uuid,
    deal_id       uuid,
    published_at  timestamptz,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS notes_owner_slug ON notes.notes (owner_id, slug);
CREATE INDEX IF NOT EXISTS notes_owner_day ON notes.notes
    (owner_id, (COALESCE(date, (created_at AT TIME ZONE 'UTC')::date)) DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS notes_project ON notes.notes (project_id) WHERE project_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS notes_deal ON notes.notes (deal_id) WHERE deal_id IS NOT NULL;

DROP TRIGGER IF EXISTS notes_touch_updated_at ON notes.notes;
CREATE TRIGGER notes_touch_updated_at
    BEFORE UPDATE ON notes.notes
    FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
