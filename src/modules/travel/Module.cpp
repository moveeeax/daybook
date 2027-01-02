#include "modules/travel/Module.hpp"

#include "modules/travel/Enabled.hpp"

namespace Features {

Platform::Feature travel() {
    return {.name = "travel", .routes = "/api/v1/travel,/api/v1/travel/*", .enabled = &Core::travel_enabled};
}

}  // namespace Features
