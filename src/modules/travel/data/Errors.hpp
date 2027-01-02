/**
 * @file Errors.hpp
 * @brief The errors of the travel repositories and their SQLSTATE translation:
 *        a CHECK of the travel tables (a bad country code, an end before the
 *        start) answers 400 `invariant`, never a 500.
 */

#pragma once

#include <set>
#include <string>
#include <string_view>

#include "platform/db/RepoErrors.hpp"
#include "platform/db/SqlErrors.hpp"

namespace Repositories::Travel {

struct NotFound : NotFoundError {
    explicit NotFound(const char* what = "travel_row") : NotFoundError(what) {}
};

struct Invariant : ValidationError {
    explicit Invariant(std::string message) : ValidationError("invariant", std::move(message)) {}
};

struct InvalidDate : ValidationError {
    InvalidDate() : ValidationError("invalid_date", "not a valid date or time") {}
};

namespace detail {

using Repositories::detail::translate_sql;

inline bool is_check_violation(std::string_view s) {
    return s == "23514";
}
/// foreign_key_violation, or restrict_violation as PostgreSQL 18 reports it.
inline bool is_fk_violation(std::string_view s) {
    return s == "23503" || s == "23001";
}
inline bool is_bad_datetime(std::string_view s) {
    return s == "22008" || s == "22007";
}

inline void translate(std::string_view sqlstate) {
    if (is_check_violation(sqlstate)) {
        throw Invariant("the row breaks a rule of the travel model");
    }
    if (is_fk_violation(sqlstate)) {
        throw Invariant("the row refers to a trip that is not there");
    }
    if (is_bad_datetime(sqlstate)) {
        throw InvalidDate();
    }
}

/// A PostgreSQL text[] literal of codes already checked as [A-Z]{2} or SCHENGEN.
inline std::string pg_array(const std::set<std::string>& codes) {
    std::string out = "{";
    for (const auto& c : codes) {
        if (out.size() > 1) {
            out += ',';
        }
        out += c;
    }
    return out + "}";
}

}  // namespace detail

}  // namespace Repositories::Travel
