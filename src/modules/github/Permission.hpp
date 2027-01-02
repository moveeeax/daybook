/**
 * @file Permission.hpp
 * @brief The GitHub section's role bit: the linked account and its repositories.
 */

#pragma once

#include <cstdint>

namespace Github {

inline constexpr std::uint32_t kUsePermission = 0x10;

}  // namespace Github
