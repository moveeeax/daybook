/**
 * @file Enabled.hpp
 * @brief The travel module's master switch (TRAVEL_ENABLED, off by default).
 *        Config::get() throws when uninitialized: that counts as off.
 */

#pragma once

#include "platform/config/Config.hpp"

namespace Core {

inline bool travel_enabled() {
    if (!Config::is_initialized())
        return false;
    return Config::get().get<bool>("travel.enabled", "TRAVEL_ENABLED", false);
}

}  // namespace Core
