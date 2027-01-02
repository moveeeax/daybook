/**
 * @file test_health_api.cpp
 * @brief /api/v1/health against a real Postgres: the permission, the reads of a
 *        linked account through the health views, CSV, coverage, the owner scope
 *        and the measurements. No call reaches Xiaomi.
 */

#include <string>
#include <utility>
#include <vector>

#include <drogon/HttpRequest.h>
#include <drogon/HttpResponse.h>
#include <gtest/gtest.h>

#include <nlohmann/json.hpp>

#include "core/users/domain/Role.hpp"
#include "e2e/openapi_check.hpp"
#include "modules/health/Permission.hpp"
#include "modules/health/api/HealthDataController.hpp"
#include "modules/health/api/MeasurementsController.hpp"
#include "platform/db/Database.hpp"
#include "test_helpers.hpp"

using json = nlohmann::json;
using namespace drogon;

namespace {

constexpr const char* kAnna = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaf41";
constexpr const char* kBoris = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbf42";
constexpr const char* kAccount = "health-api-test-account";

Security::Auth::AuthPrincipal principal(const char* who, std::uint32_t extra = Health::kUsePermission) {
    Security::Auth::AuthPrincipal p;
    p.subject = who;
    p.raw_claims = json{{"sub", who}, {"permissions", Domain::Permission::kGeneral | extra}};
    return p;
}

json body_of(const HttpResponsePtr& r) {
    return json::parse(std::string(r->body()));
}

class HealthApiTest : public TestHelpers::CoreBackedTest {
protected:
    Api::HealthDataController c;
    Api::MeasurementsController m;

    std::string config_file_name() const override { return "health_api_test_config.json"; }
    void config_overrides(nlohmann::json& cfg) override { cfg["health"]["enabled"] = true; }

    void SetUp() override {
        TestHelpers::CoreBackedTest::SetUp();
        if (::testing::Test::IsSkipped())
            return;
        Database::get().execute_write([](auto& txn) {
            txn.exec_params("DELETE FROM health.source WHERE external_account = $1", std::string(kAccount));
            for (const char* id : {kAnna, kBoris}) {
                const std::string o = id;
                txn.exec_params("DELETE FROM mi_accounts WHERE owner_id = $1::uuid", o);
                txn.exec_params("DELETE FROM tape_measurements WHERE owner_id = $1::uuid", o);
                txn.exec_params(
                    "INSERT INTO users (id, email, confirmed, role_id) "
                    "VALUES ($1::uuid, $2, TRUE, (SELECT id FROM roles ORDER BY id LIMIT 1)) "
                    "ON CONFLICT DO NOTHING",
                    o,
                    o + "@example.test");
            }
            return true;
        });
    }

    /// Anna's link and one row of several kinds on 2026-03-02.
    void seed() {
        Database::get().execute_write([](auto& txn) {
            const std::string account = kAccount;
            txn.exec_params(
                "INSERT INTO mi_accounts (owner_id, xiaomi_user_id, pass_token_sealed, nonce) "
                "VALUES ($1::uuid, $2, 'x', 'x')",
                std::string(kAnna),
                account);
            const int source = txn.exec_params("SELECT health.source_of($1)", account)[0][0].template as<int>();
            txn.exec_params("INSERT INTO health.activity_day (source_id, date, steps) VALUES ($1, '2026-03-02', 4200)",
                            source);
            txn.exec_params(
                "INSERT INTO health.sample (source_id, metric, at, value) VALUES "
                "($1, 3, '2026-03-02T05:00:00Z', 52), ($1, 4, '2026-03-02T06:00:00Z', 97), "
                "($1, 5, '2026-03-02T07:00:00Z', 40)",
                source);
            const long sleep = txn.exec_params(
                                      "INSERT INTO health.sleep (source_id, external_id, start_at, end_at, "
                                      "duration_minutes, asleep_minutes, awake_minutes, score) VALUES "
                                      "($1, 's1', '2026-03-01T22:00:00Z', '2026-03-02T05:00:00Z', 420, 400, 20, 80) "
                                      "RETURNING id",
                                      source)[0][0]
                                   .template as<long>();
            txn.exec_params(
                "INSERT INTO health.sleep_stage (sleep_id, position, stage, minutes) VALUES ($1, 0, "
                "'deep', 90)",
                sleep);
            txn.exec_params(
                "INSERT INTO health.body (source_id, at, weight_kg) VALUES ($1, '2026-03-02T08:00:00Z', 80.5)", source);
            return true;
        });
    }

    template <typename Fn>
    HttpResponsePtr call(const Security::Auth::AuthPrincipal& who,
                         HttpMethod method,
                         const json& body,
                         Fn fn,
                         const std::vector<std::pair<std::string, std::string>>& params = {}) {
        auto req = TestHelpers::authed_json(who, body, method);
        for (const auto& [k, v] : params) {
            req->setParameter(k, v);
        }
        HttpResponsePtr captured;
        fn(req, [&](const HttpResponsePtr& r) { captured = r; });
        EXPECT_TRUE(captured);
        return captured;
    }

    HttpResponsePtr read(const char* who, const std::string& type, const std::string& format = "") {
        return call(principal(who),
                    Get,
                    json::object(),
                    [&](auto req, auto cb) { c.data(req, std::move(cb), type); },
                    {{"from", "2026-03-01"}, {"to", "2026-03-03"}, {"format", format}});
    }

    json rows(const char* who, const std::string& type) {
        auto r = read(who, type);
        EXPECT_EQ(r->statusCode(), k200OK) << std::string(r->body());
        OpenApiCheck::expect_matches_schema(std::string(r->body()), "GET", "/api/v1/health/data/{type}", 200);
        return body_of(r)["data"];
    }
};

}  // namespace

TEST_F(HealthApiTest, TheRoleNeedsThePermission) {
    auto r =
        call(principal(kAnna, 0), Get, json::object(), [&](auto req, auto cb) { c.accountStatus(req, std::move(cb)); });
    EXPECT_EQ(r->statusCode(), k403Forbidden);
}

TEST_F(HealthApiTest, ALinkedAccountReadsItsRowsAndNobodyElse) {
    seed();
    for (const char* type : {"daily_activity", "sleep", "heart_rate", "stress", "spo2", "body_measurements"}) {
        EXPECT_EQ(rows(kAnna, type).size(), 1u) << type;
        EXPECT_TRUE(rows(kBoris, type).empty()) << type;
    }
    EXPECT_TRUE(rows(kAnna, "workouts").empty());
    EXPECT_TRUE(rows(kAnna, "abnormal_heart_beat").empty());
    EXPECT_EQ(rows(kAnna, "sleep")[0]["stages"][0]["stage"], "deep");
    EXPECT_EQ(rows(kAnna, "heart_rate")[0]["timestamp"], "2026-03-02T05:00:00+00:00");

    const auto csv = read(kAnna, "daily_activity", "csv");
    ASSERT_EQ(csv->statusCode(), k200OK);
    EXPECT_NE(std::string(csv->body()).find("4200"), std::string::npos);

    auto r = call(principal(kAnna), Get, json::object(), [&](auto req, auto cb) { c.coverage(req, std::move(cb)); });
    ASSERT_EQ(r->statusCode(), k200OK) << std::string(r->body());
    EXPECT_EQ(body_of(r)["data"]["spo2"]["records"], 1);
}

TEST_F(HealthApiTest, BadReadsAreRefused) {
    EXPECT_EQ(read(kAnna, "nothing")->statusCode(), k404NotFound);
    auto r = call(principal(kAnna),
                  Get,
                  json::object(),
                  [&](auto req, auto cb) { c.data(req, std::move(cb), "sleep"); },
                  {{"from", "2024-01-01"}, {"to", "2026-03-03"}});
    EXPECT_EQ(r->statusCode(), k400BadRequest);
}

TEST_F(HealthApiTest, Measurements) {
    auto created =
        call(principal(kAnna), Post, json{{"date", "2026-03-02"}, {"waist_cm", 82.5}}, [&](auto req, auto cb) {
            m.create(req, std::move(cb));
        });
    ASSERT_EQ(created->statusCode(), k201Created) << std::string(created->body());
    const std::string id = body_of(created)["data"]["id"].get<std::string>();

    auto theirs =
        call(principal(kBoris), Delete, json::object(), [&](auto req, auto cb) { m.remove(req, std::move(cb), id); });
    EXPECT_EQ(theirs->statusCode(), k404NotFound);

    auto edited = call(
        principal(kAnna), Patch, json{{"chest_cm", 100}}, [&](auto req, auto cb) { m.update(req, std::move(cb), id); });
    ASSERT_EQ(edited->statusCode(), k200OK) << std::string(edited->body());
    EXPECT_EQ(body_of(edited)["data"]["waist_cm"], 82.5);

    auto list = call(principal(kAnna), Get, json::object(), [&](auto req, auto cb) { m.list(req, std::move(cb)); });
    ASSERT_EQ(list->statusCode(), k200OK);
    EXPECT_EQ(body_of(list)["total"], 1);
}
