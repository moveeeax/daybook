/**
 * @file support.hpp
 * @brief What the money suites share: a principal with the money permission,
 *        and the response checks against docs/openapi.yaml.
 */

#pragma once

#include <string>

#include <drogon/HttpResponse.h>
#include <gtest/gtest.h>

#include <nlohmann/json.hpp>

#include "core/users/domain/Role.hpp"
#include "e2e/openapi_check.hpp"
#include "modules/money/Permission.hpp"
#include "test_helpers.hpp"

namespace MoneyTest {

inline Security::Auth::AuthPrincipal user(const std::string& id) {
    Security::Auth::AuthPrincipal p;
    p.subject = id;
    p.raw_claims = nlohmann::json{{"sub", id}, {"permissions", Domain::Permission::kGeneral | Money::kUsePermission}};
    return p;
}

inline nlohmann::json body_of(const drogon::HttpResponsePtr& resp) {
    return nlohmann::json::parse(std::string(resp->body()));
}

inline const char* method_name(drogon::HttpMethod m) {
    switch (m) {
        case drogon::Post:
            return "POST";
        case drogon::Put:
            return "PUT";
        case drogon::Patch:
            return "PATCH";
        case drogon::Delete:
            return "DELETE";
        default:
            return "GET";
    }
}

/// A 2xx body against the response schema of (method, spec path); other
/// statuses are asserted by the caller.
inline void expect_2xx_matches_schema(const drogon::HttpResponsePtr& resp,
                                      drogon::HttpMethod method,
                                      const std::string& spec_path) {
    ASSERT_NE(resp, nullptr) << "no response captured for " << method_name(method) << " " << spec_path;
    const int status = static_cast<int>(resp->statusCode());
    if (status >= 200 && status < 300)
        OpenApiCheck::expect_matches_schema(std::string(resp->body()), method_name(method), spec_path, status);
}

}  // namespace MoneyTest
