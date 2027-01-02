/**
 * @file Enabled.hpp
 * @brief The health module's master switch (HEALTH_ENABLED, off by default).
 *        Config::get() throws when uninitialized: that counts as off.
 */

#pragma once

#include "platform/config/Config.hpp"

namespace Core {

inline bool health_enabled() {
    if (!Config::is_initialized())
        return false;
    return Config::get().get<bool>("health.enabled", "HEALTH_ENABLED", false);
}

}  // namespace Core
