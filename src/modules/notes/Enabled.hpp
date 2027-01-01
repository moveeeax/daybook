/**
 * @file Enabled.hpp
 * @brief The notes module's master switch (NOTES_ENABLED, off by default).
 *        Config::get() throws when uninitialized: that counts as off.
 */

#pragma once

#include "platform/config/Config.hpp"

namespace Core {

inline bool notes_enabled() {
    if (!Config::is_initialized())
        return false;
    return Config::get().get<bool>("notes.enabled", "NOTES_ENABLED", false);
}

}  // namespace Core
