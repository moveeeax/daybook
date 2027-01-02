/**
 * @file Support.hpp
 * @brief What the money handlers share besides platform/http: field checks,
 *        the caller's day, and the small answers.
 */

#pragma once

#include <chrono>
#include <cstddef>
#include <functional>
#include <limits>
#include <optional>
#include <regex>
#include <string>

#include <drogon/HttpRequest.h>
#include <drogon/HttpResponse.h>

#include <nlohmann/json.hpp>

#include "platform/http/FieldChecks.hpp"
#include "platform/http/JsonRequest.hpp"
#include "platform/http/RequestUtils.hpp"
#include "platform/http/Validation.hpp"
#include "platform/utils/Date.hpp"
#include "platform/utils/ErrorResponse.hpp"

namespace Api {

using ZoneToday = std::function<std::optional<std::string>(const std::string& tz)>;

/**
 * @brief The caller's today: today in ?tz= when it names a zone, else
 *        @p utc_today. A user east of UTC is already in tomorrow for hours
 *        while UTC is not; a default taken from UTC would file their morning
 *        under yesterday. A tz that is not a zone falls back to UTC here; a
 *        controller that refuses it says so itself.
 */
inline std::string local_today(const drogon::HttpRequestPtr& req,
                               const ZoneToday& zone_today,
                               const std::string& utc_today) {
    const std::string tz = req->getParameter("tz");
    if (!tz.empty()) {
        try {
            if (auto day = zone_today(tz)) {
                return *day;
            }
        } catch (const std::exception&) {
            // The resolver could not answer (the database is away): the day falls back to UTC, and
            // the handler's own queries report the outage where its error mapping is.
        }
    }
    return utc_today;
}

/// The day a request is about: ?date= as given (the caller checks it), else local_today.
inline std::string request_day(const drogon::HttpRequestPtr& req,
                               const ZoneToday& zone_today,
                               const std::string& utc_today) {
    const std::string date = req->getParameter("date");
    return date.empty() ? local_today(req, zone_today, utc_today) : date;
}

inline drogon::HttpResponsePtr job_accepted(const nlohmann::json& job) {
    auto resp = Response::ok(nlohmann::json{{"data", {{"id", job["id"]}, {"status", job["status"]}}}});
    resp->setStatusCode(drogon::k202Accepted);
    return resp;
}

/// 429 too_many_parses: the owner has as many parses open as a table allows.
inline drogon::HttpResponsePtr too_many_parses() {
    return ErrorResponse::make({drogon::k429TooManyRequests,
                                "too_many_parses",
                                "wait for your running parses to finish",
                                nlohmann::json{{"retry_after_sec", 30}}});
}

}  // namespace Api

namespace Api::Fields {

/// A time of day as HH:MM, 00:00 to 23:59.
inline const std::regex kTimeRe(R"(^([01]\d|2[0-3]):[0-5]\d$)");
/// kTimeRe that also takes a one-digit hour ("8:30").
inline const std::regex kLooseTimeRe(R"(^([01]?\d|2[0-3]):[0-5]\d$)");

/// A time of day as HH:MM; @p allow_single_digit_hour takes "8:30" too.
inline bool is_hhmm(const std::string& text, bool allow_single_digit_hour = false) {
    return std::regex_match(text, allow_single_digit_hour ? kLooseTimeRe : kTimeRe);
}

/// A currency code: three upper-case letters (ISO 4217 shape).
inline const std::regex kCurrencyRe(R"(^[A-Z]{3}$)");

/// Optional currency code field; null is "unset". @p example is the code the
/// message shows ("KZT"), so each module keeps its own wording.
inline void currency_code(Validation::Errors& errs,
                          const nlohmann::json& body,
                          const std::string& field,
                          const std::string& example) {
    if (!body.contains(field) || body[field].is_null()) {
        return;
    }
    if (!body[field].is_string() || !std::regex_match(body[field].get<std::string>(), kCurrencyRe)) {
        errs.add(field, "bad_format", "expected an ISO code like " + example);
    }
}

/// Optional number within [lo, hi]; null is "unset".
inline void number_range(
    Validation::Errors& errs, const nlohmann::json& body, const std::string& field, double lo, double hi) {
    if (!body.contains(field) || body[field].is_null()) {
        return;
    }
    if (!body[field].is_number()) {
        errs.add(field, "not_number", "must be a number");
        return;
    }
    const double v = body[field].get<double>();
    if (!(v >= lo && v <= hi)) {
        errs.add(field, "out_of_range", "must be in " + nlohmann::json(lo).dump() + ".." + nlohmann::json(hi).dump());
    }
}

/// Significant digits of a JSON number as text: an integer as written, a double
/// in the shortest form that reads back to the same value (nlohmann's dump).
/// Leading and trailing zeros do not count; the exponent does not either.
inline int significant_digits(const std::string& number_text) {
    const std::string mantissa = number_text.substr(0, number_text.find_first_of("eE"));
    std::string digits;
    for (const char c : mantissa) {
        if (c >= '0' && c <= '9') {
            digits.push_back(c);
        }
    }
    const auto first = digits.find_first_not_of('0');
    if (first == std::string::npos) {
        return 0;
    }
    const auto last = digits.find_last_not_of('0');
    return static_cast<int>(last - first + 1);
}

/// A double holds 15 significant decimal digits exactly; past that the amount
/// stored is not the amount the client meant.
inline constexpr int kAmountDigitsMax = 15;

/// number_range for money: also refuses more than kAmountDigitsMax significant
/// digits (code `precision`), so the numeric column stores what was sent.
inline void amount_range(
    Validation::Errors& errs, const nlohmann::json& body, const std::string& field, double lo, double hi) {
    number_range(errs, body, field, lo, hi);
    if (!body.contains(field) || !body[field].is_number()) {
        return;
    }
    const double v = body[field].get<double>();
    if (v >= lo && v <= hi && significant_digits(body[field].dump()) > kAmountDigitsMax) {
        errs.add(field, "precision", "must have at most " + std::to_string(kAmountDigitsMax) + " significant digits");
    }
}

inline std::optional<double> opt_number(const nlohmann::json& body, const std::string& field) {
    if (body.contains(field) && body[field].is_number()) {
        return body[field].get<double>();
    }
    return std::nullopt;
}

/// An integer field that fits an int; nullopt when absent, not an integer, or out of the int range.
/// get<int>() alone narrows 4294967297 to 1, which would then pass a 1..N range check.
inline std::optional<int> opt_int(const nlohmann::json& body, const std::string& field) {
    if (!body.contains(field) || !body[field].is_number_integer()) {
        return std::nullopt;
    }
    const auto& v = body[field];
    if (v.is_number_unsigned()) {
        const auto u = v.get<unsigned long long>();
        if (u > static_cast<unsigned long long>(std::numeric_limits<int>::max())) {
            return std::nullopt;
        }
        return static_cast<int>(u);
    }
    const auto s = v.get<long long>();
    if (s < std::numeric_limits<int>::min() || s > std::numeric_limits<int>::max()) {
        return std::nullopt;
    }
    return static_cast<int>(s);
}

inline std::string today_utc() {
    return Utils::Date::today_utc();
}

/// The longest Idempotency-Key a parse job keeps on its row.
inline constexpr std::size_t kIdempotencyKeyMax = 200;

/// The request's Idempotency-Key for a parse that keeps it on its job row (a
/// retried POST finds its job, with or without the Redis middleware); nullopt
/// when absent. A key longer than kIdempotencyKeyMax is refused through @p errs.
inline std::optional<std::string> idempotency_key(const drogon::HttpRequestPtr& req, Validation::Errors& errs) {
    const std::string& key = req->getHeader("Idempotency-Key");
    if (key.empty()) {
        return std::nullopt;
    }
    if (key.size() > kIdempotencyKeyMax) {
        errs.add("Idempotency-Key", "too_long", "max length " + std::to_string(kIdempotencyKeyMax));
        return std::nullopt;
    }
    return key;
}

}  // namespace Api::Fields
