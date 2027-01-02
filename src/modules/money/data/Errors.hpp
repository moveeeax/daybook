/**
 * @file Errors.hpp
 * @brief The errors of the money repositories and the SQLSTATE translation
 *        they share. An Invariant is one of the seven rules of the owner's
 *        model (spec §2) tripped by a write: the controller answers 400 with
 *        the message, never a 500.
 */

#pragma once

#include <string>
#include <string_view>

#include "platform/db/RepoErrors.hpp"
#include "platform/db/SqlErrors.hpp"

namespace Repositories::Money {

struct NotFound : NotFoundError {
    explicit NotFound(const char* what = "money_row") : NotFoundError(what) {}
};

struct Invariant : ValidationError {
    explicit Invariant(std::string message) : ValidationError("invariant", std::move(message)) {}
};

struct Duplicate : ConflictError {
    Duplicate() : ConflictError("duplicate", "a row with this external_id already exists") {}
};

/// A parse that is not finished, or whose lines were accepted already.
struct AlreadyAccepted : ConflictError {
    AlreadyAccepted()
        : ConflictError("already_accepted", "the parse is not finished or its lines were accepted already") {}
};

/// A delete that lost a race: a row referencing the account or category
/// arrived after the "is it used" check of the same delete.
struct InUse : ConflictError {
    InUse() : ConflictError("in_use", "rows were added to it meanwhile; it was not deleted") {}
};

/// A currency's decimals lowered while an account, a budget or a receipt in it
/// keeps amounts at the old scale (check_scale_in would refuse them afterwards).
struct DecimalsInUse : ConflictError {
    DecimalsInUse()
        : ConflictError("decimals_in_use",
                        "an account, a budget or a receipt in this currency keeps its decimals; fewer decimals "
                        "would leave their amounts unrepresentable") {}
};

/// A date PostgreSQL could not read.
struct InvalidDate : ValidationError {
    InvalidDate() : ValidationError("invalid_date", "not a valid date") {}
};

namespace detail {

// The shared SQLSTATE wrapper, reachable as detail::translate_sql from this namespace.
using Repositories::detail::throw_on;
using Repositories::detail::translate_sql;

/// A row that is still referenced: 23001 (restrict) or 23503 (foreign key).
inline bool is_fk_violation(std::string_view ss) {
    return ss == "23503" || ss == "23001";
}

/// throw_on for the foreign-key case: both SQLSTATEs above throw E.
template <typename E>
auto throw_on_fk() {
    return [](std::string_view ss) {
        if (is_fk_violation(ss))
            throw E{};
    };
}

/// CHECK and FK violations of the money tables as Invariant; a bad date as InvalidDate.
inline void translate(std::string_view sqlstate) {
    if (sqlstate == "23514") {
        throw Invariant("the row breaks a rule of the money model");
    }
    if (is_fk_violation(sqlstate)) {  // foreign_key_violation, restrict_violation
        throw Invariant("the row refers to an account, category or currency that is not there");
    }
    // unique_violation: only external_id is unique among user-written columns
    if (sqlstate == "23505") {
        throw Duplicate();
    }
    if (sqlstate == "22008" || sqlstate == "22007") {
        throw InvalidDate();
    }
}

}  // namespace detail

}  // namespace Repositories::Money
