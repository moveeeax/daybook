#include "core/auth/Module.hpp"

#include "platform/config/Config.hpp"

namespace Features {

Platform::Feature auth() {
    return {.name = "auth", .public_paths = "/api/v1/auth/login,/api/v1/auth/register,/api/v1/auth/refresh"};
}

bool registration_open() {
    return Config::get().get<bool>("auth.registration_enabled", "AUTH_REGISTRATION_ENABLED", true);
}

}  // namespace Features
