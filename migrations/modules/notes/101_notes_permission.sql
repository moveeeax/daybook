-- Migration 101: the notes permission (0x04, modules/notes/Permission.hpp).
-- Every signed-in user could use the notes before the bit existed, so every
-- role gets it. The administrator role (0x40000000) passes any check already
-- and stays as it is.
UPDATE roles SET permissions = permissions | 4 WHERE permissions & 1073741824 = 0;
