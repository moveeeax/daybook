/**
 * @file FieldChecks.hpp
 * @brief Field checks data controllers share beyond Validation.hpp: a calendar
 *        day, text measured in characters, and the "null clears it" reader of a
 *        patch.
 */

#pragma once

#include <chrono>
#include <cstddef>
#include <optional>
#include <regex>
#include <string>
#include <utility>

#include <nlohmann/json.hpp>

#include "platform/http/Validation.hpp"
#include "platform/utils/Utf8.hpp"

namespace Api::Fields {

/// A real calendar day between 1900 and 2100: the shape alone lets "2026-02-30" through.
inline bool is_calendar_date(const std::string& text) {
    static const std::regex shape(R"(^\d{4}-\d{2}-\d{2}$)");
    if (!std::regex_match(text, shape)) {
        return false;
    }
    const std::chrono::year_month_day day{std::chrono::year{std::stoi(text.substr(0, 4))},
                                          std::chrono::month{static_cast<unsigned>(std::stoi(text.substr(5, 2)))},
                                          std::chrono::day{static_cast<unsigned>(std::stoi(text.substr(8, 2)))}};
    const int year = static_cast<int>(day.year());
    return day.ok() && year >= 1900 && year <= 2100;
}

/// Optional date field; null is "unset".
inline void date_field(Validation::Errors& errs, const nlohmann::json& body, const std::string& field) {
    if (!body.contains(field) || body[field].is_null()) {
        return;
    }
    if (!body[field].is_string() || !is_calendar_date(body[field].get<std::string>())) {
        errs.add(field, "bad_format", "expected a calendar day as YYYY-MM-DD");
    }
}

/// Like Validation::string_length, but in characters: the table CHECKs count
/// characters too, and a Cyrillic name must not get half the room.
inline void text_length(
    Validation::Errors& errs, const nlohmann::json& body, const std::string& field, std::size_t lo, std::size_t hi) {
    if (!body.contains(field) || body[field].is_null()) {
        return;
    }
    if (!body[field].is_string()) {
        errs.add(field, "invalid", "must be a string");
        return;
    }
    const std::size_t n = Utils::Utf8::length(body[field].get<std::string>());
    if (n < lo) {
        errs.add(field, "too_short", "min length " + std::to_string(lo));
    } else if (n > hi) {
        errs.add(field, "too_long", "max length " + std::to_string(hi));
    }
}

/// A nullable text field of a patch: the outer optional is empty when the field
/// is absent, the inner one when it is null (or not a string: the caller's
/// checks refuse that before the read), else the text.
inline std::optional<std::optional<std::string>> patch_text(const nlohmann::json& body, const std::string& field) {
    if (!body.contains(field)) {
        return std::nullopt;
    }
    return std::optional<std::optional<std::string>>(std::in_place, Validation::opt_string(body, field));
}

}  // namespace Api::Fields
