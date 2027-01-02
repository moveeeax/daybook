/**
 * @file Permission.hpp
 * @brief The role bit of the notes module. Bits are shared by the core and all
 *        modules (core/users/domain/Role.hpp): never give a used one to anything
 *        else, even after its module is removed, because roles keep it.
 *        Mirrored in frontend/src/modules/notes/index.tsx.
 */

#pragma once

#include <cstdint>

namespace Notes {

/// Use the notes: every /api/v1/notes route asks for it.
inline constexpr std::uint32_t kUsePermission = 0x04;

}  // namespace Notes
