/**
 * @file Support.hpp
 * @brief Field checks the travel handlers use besides platform/http.
 */

#pragma once

#include <functional>
#include <limits>
#include <optional>
#include <regex>
#include <string>

#include <drogon/HttpRequest.h>
#include <drogon/HttpResponse.h>

#include <nlohmann/json.hpp>

#include "platform/db/Zones.hpp"
#include "platform/http/FieldChecks.hpp"
#include "platform/utils/Date.hpp"
#include "platform/utils/ErrorResponse.hpp"

namespace Api::TravelSupport {

inline constexpr int kAmountDigitsMax = 15;

/// A time of day as HH:MM, 00:00 to 23:59.
inline bool is_hhmm(const std::string& text) {
    static const std::regex shape(R"(^([01]\d|2[0-3]):[0-5]\d$)");
    return std::regex_match(text, shape);
}

/// Significant decimal digits of a JSON number's text.
inline int significant_digits(const std::string& number_text) {
    std::string digits;
    for (const char c : number_text.substr(0, number_text.find_first_of("eE"))) {
        if (c >= '0' && c <= '9') {
            digits.push_back(c);
        }
    }
    const auto first = digits.find_first_not_of('0');
    if (first == std::string::npos) {
        return 0;
    }
    return static_cast<int>(digits.find_last_not_of('0') - first + 1);
}

/// A whole number that fits an int, else nullopt.
inline std::optional<int> opt_int(const nlohmann::json& body, const std::string& field) {
    if (!body.contains(field) || !body[field].is_number_integer()) {
        return std::nullopt;
    }
    const auto v = body[field].get<long long>();
    if (v < std::numeric_limits<int>::min() || v > std::numeric_limits<int>::max()) {
        return std::nullopt;
    }
    return static_cast<int>(v);
}

/// The day a request is about: ?date= as given, else today in ?tz=, else today in UTC.
/// nullopt (answered) when ?date= is not a calendar day.
inline std::optional<std::string> day_param(const drogon::HttpRequestPtr& req,
                                            const std::function<void(const drogon::HttpResponsePtr&)>& callback) {
    std::string date = req->getParameter("date");
    if (date.empty()) {
        const std::string tz = req->getParameter("tz");
        const auto local = tz.empty() ? std::nullopt : Repositories::Zones::today_in(tz);
        date = local ? *local : Utils::Date::today_utc();
    }
    if (!Api::Fields::is_calendar_date(date)) {
        callback(ErrorResponse::bad_request("invalid_query", "date must be a calendar day"));
        return std::nullopt;
    }
    return date;
}

}  // namespace Api::TravelSupport
