/**
 * @file Enabled.hpp
 * @brief The github module's master switch (GITHUB_ENABLED, off by default).
 *        Config::get() throws when uninitialized: that counts as off.
 */

#pragma once

#include "platform/config/Config.hpp"

namespace Core {

inline bool github_enabled() {
    if (!Config::is_initialized())
        return false;
    return Config::get().get<bool>("github.enabled", "GITHUB_ENABLED", false);
}

}  // namespace Core
