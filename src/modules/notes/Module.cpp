#include "modules/notes/Module.hpp"

#include "modules/notes/Enabled.hpp"

namespace Features {

Platform::Feature notes() {
    return {.name = "notes", .routes = "/api/v1/notes,/api/v1/notes/*", .enabled = &Core::notes_enabled};
}

}  // namespace Features
