/**
 * @file Enabled.hpp
 * @brief The money module's master switch (MONEY_ENABLED, off by default).
 *        Config::get() throws when uninitialized: that counts as off.
 */

#pragma once

#include "platform/config/Config.hpp"

namespace Core {

inline bool money_enabled() {
    if (!Config::is_initialized())
        return false;
    return Config::get().get<bool>("money.enabled", "MONEY_ENABLED", false);
}

}  // namespace Core
