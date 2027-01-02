-- Migration 103: the GitHub section. A user links their account through an
-- OAuth App; the token is sealed with the server key (github.token_key). The
-- worker job github_sync stores one row per repository with the verdict of the
-- attention rules; a mute silences one rule for one repository.

CREATE TABLE IF NOT EXISTS github_links (
    owner_id      uuid        PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    login         text        NOT NULL DEFAULT '',
    token_sealed  text        NOT NULL,
    token_nonce   text        NOT NULL,
    scopes        text        NOT NULL DEFAULT '',
    linked_at     timestamptz NOT NULL DEFAULT now(),
    synced_at     timestamptz NULL,
    sync_error    text        NULL,
    org_hint      text        NOT NULL DEFAULT '',
    updated_at    timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS github_links_touch_updated_at ON github_links;
CREATE TRIGGER github_links_touch_updated_at BEFORE UPDATE ON github_links
    FOR EACH ROW EXECUTE FUNCTION touch_updated_at();

CREATE TABLE IF NOT EXISTS github_repos (
    owner_id        uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    gh_node_id      text        NOT NULL,
    full_name       text        NOT NULL,
    repo_owner      text        NOT NULL,
    name            text        NOT NULL,
    visibility      text        NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private', 'internal')),
    fork            boolean     NOT NULL DEFAULT false,
    archived        boolean     NOT NULL DEFAULT false,
    description     text        NOT NULL DEFAULT '',
    topics          text[]      NOT NULL DEFAULT '{}',
    license         text        NOT NULL DEFAULT '',
    stars           integer     NOT NULL DEFAULT 0 CHECK (stars >= 0),
    pushed_at       timestamptz NULL,
    default_branch  text        NOT NULL DEFAULT '',
    open_issues     integer     NOT NULL DEFAULT 0 CHECK (open_issues >= 0),
    open_prs        integer     NOT NULL DEFAULT 0 CHECK (open_prs >= 0),
    open_alerts     integer     NOT NULL DEFAULT 0 CHECK (open_alerts >= 0),
    checks          text        NOT NULL DEFAULT 'none' CHECK (checks IN ('success', 'failure', 'pending', 'none')),
    has_readme      boolean     NOT NULL DEFAULT false,
    attention       jsonb       NOT NULL DEFAULT '[]'::jsonb,
    synced_at       timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (owner_id, gh_node_id)
);

CREATE INDEX IF NOT EXISTS github_repos_owner_full_name ON github_repos (owner_id, full_name);

CREATE TABLE IF NOT EXISTS github_mutes (
    owner_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    full_name   text        NOT NULL,
    rule        text        NOT NULL CHECK (rule IN ('checks', 'alerts', 'prs', 'issues', 'hygiene', 'stale')),
    created_at  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (owner_id, full_name, rule)
);

-- The GitHub permission (0x10, modules/github/Permission.hpp) for the roles that
-- exist. The administrator role (0x40000000) passes any check already.
UPDATE roles SET permissions = permissions | 16 WHERE permissions & 1073741824 = 0;
