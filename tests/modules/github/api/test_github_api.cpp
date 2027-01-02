/**
 * @file test_github_api.cpp
 * @brief /api/v1/github against a real Postgres and Redis: the permission, one
 *        sync of a linked account over a scripted GitHub, the views, a mute,
 *        the owner scope, "Sync now" without a job queue and the unlink.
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
#include "modules/github/Permission.hpp"
#include "modules/github/api/GithubController.hpp"
#include "modules/github/data/LinkRepository.hpp"
#include "modules/github/domain/Http.hpp"
#include "modules/github/domain/Seal.hpp"
#include "modules/github/jobs/Sync.hpp"
#include "platform/db/Database.hpp"
#include "test_helpers.hpp"

using json = nlohmann::json;
using namespace drogon;

namespace {

constexpr const char* kAnna = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaab41";
constexpr const char* kBoris = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb42";

/// 32 zero bytes, base64url.
std::string test_key() {
    return std::string(43, 'A');
}

/// GitHub with one user, no organisation and one repository with an open issue.
struct OneRepo : Github::Http::Transport {
    Github::Http::Response send(const Github::Http::Request& r) override {
        if (r.url != std::string(Github::kGraphqlUrl))
            return {204, ""};
        const json repo{{"id", "R_1"},
                        {"name", "tool"},
                        {"nameWithOwner", "anna/tool"},
                        {"owner", {{"login", "anna"}}},
                        {"visibility", "PRIVATE"},
                        {"pushedAt", "2026-12-01T10:00:00Z"},
                        {"issues", {{"totalCount", 2}}}};
        const json page{{"pageInfo", {{"hasNextPage", false}}}, {"nodes", json::array({repo})}};
        const json viewer{{"login", "anna"}, {"organizations", {{"nodes", json::array()}}}, {"repositories", page}};
        return {200, json{{"data", {{"viewer", viewer}}}}.dump()};
    }
};

Security::Auth::AuthPrincipal principal(const char* who, std::uint32_t extra = Github::kUsePermission) {
    Security::Auth::AuthPrincipal p;
    p.subject = who;
    p.raw_claims = json{{"sub", who}, {"permissions", Domain::Permission::kGeneral | extra}};
    return p;
}

class GithubApiTest : public TestHelpers::CoreBackedTest {
protected:
    Api::GithubController c;
    OneRepo github;

    std::string config_file_name() const override { return "github_api_test_config.json"; }
    void config_overrides(nlohmann::json& cfg) override {
        cfg["github"] = {{"enabled", true},
                         {"client_id", "cid"},
                         {"client_secret", "not-a-secret"},
                         {"redirect_url", "https://app.test/api/v1/github/oauth/callback"},
                         {"token_key", test_key()}};
    }

    void SetUp() override {
        TestHelpers::CoreBackedTest::SetUp();
        if (::testing::Test::IsSkipped())
            return;
        Database::get().execute_write([](auto& txn) {
            for (const char* id : {kAnna, kBoris}) {
                const std::string o = id;
                for (const char* table : {"github_mutes", "github_repos", "github_links"})
                    txn.exec_params(std::string("DELETE FROM ") + table + " WHERE owner_id = $1::uuid", o);
                txn.exec_params(
                    "INSERT INTO users (id, email, confirmed, role_id) "
                    "VALUES ($1::uuid, $2, TRUE, (SELECT id FROM roles ORDER BY id LIMIT 1)) "
                    "ON CONFLICT DO NOTHING",
                    o,
                    o + "@example.test");
            }
            return true;
        });
        Github::Http::install_for_testing(&github);
        const auto sealed = Github::Seal::seal("gho_test", test_key());
        Repositories::Github::LinkRepository().set(kAnna, "anna", sealed.ciphertext, sealed.nonce, "repo read:org");
    }

    void TearDown() override {
        Github::Http::install_for_testing(nullptr);
        TestHelpers::CoreBackedTest::TearDown();
    }

    template <typename Fn>
    HttpResponsePtr call(const Security::Auth::AuthPrincipal& who,
                         HttpMethod method,
                         Fn fn,
                         const std::vector<std::pair<std::string, std::string>>& params = {}) {
        auto req = TestHelpers::authed(who, method);
        for (const auto& [k, v] : params)
            req->setParameter(k, v);
        HttpResponsePtr captured;
        fn(req, [&](const HttpResponsePtr& r) { captured = r; });
        EXPECT_TRUE(captured);
        return captured;
    }

    json list(const char* who, const std::string& view = "attention") {
        auto r = call(principal(who), Get, [&](auto req, auto cb) { c.repos(req, std::move(cb)); }, {{"view", view}});
        EXPECT_EQ(r->statusCode(), k200OK) << std::string(r->body());
        OpenApiCheck::expect_matches_schema(std::string(r->body()), "GET", "/api/v1/github/repos", 200);
        return json::parse(std::string(r->body()));
    }
};

}  // namespace

TEST_F(GithubApiTest, TheRoleNeedsThePermission) {
    auto r = call(principal(kAnna, 0), Get, [&](auto req, auto cb) { c.status(req, std::move(cb)); });
    EXPECT_EQ(r->statusCode(), k403Forbidden);
}

TEST_F(GithubApiTest, ASyncFillsTheListOfItsOwnerOnly) {
    EXPECT_EQ(Github::sync_one(kAnna)["status"], "done");
    const json mine = list(kAnna);
    ASSERT_EQ(mine["data"].size(), 1u);
    EXPECT_EQ(mine["data"][0]["full_name"], "anna/tool");
    EXPECT_EQ(mine["data"][0]["attention"][0]["rule"], "issues");
    EXPECT_EQ(mine["counts"]["all"], 1);
    EXPECT_EQ(mine["counts"]["rules"]["issues"], 1);
    EXPECT_EQ(mine["counts"]["rules"]["checks"], 0);
    const auto by_rule = [&](const char* rule) {
        auto r = call(principal(kAnna), Get, [&](auto req, auto cb) { c.repos(req, std::move(cb)); }, {{"rule", rule}});
        return json::parse(std::string(r->body()))["data"].size();
    };
    EXPECT_EQ(by_rule("issues"), 1u);
    EXPECT_EQ(by_rule("checks"), 0u);

    auto status = call(principal(kAnna), Get, [&](auto req, auto cb) { c.status(req, std::move(cb)); });
    ASSERT_EQ(status->statusCode(), k200OK);
    OpenApiCheck::expect_matches_schema(std::string(status->body()), "GET", "/api/v1/github", 200);

    auto theirs = call(principal(kBoris), Get, [&](auto req, auto cb) { c.repos(req, std::move(cb)); });
    EXPECT_EQ(theirs->statusCode(), k404NotFound);
}

TEST_F(GithubApiTest, AMuteTakesTheRuleOutAndUnlinkForgetsEverything) {
    Github::sync_one(kAnna);
    auto muted =
        call(principal(kAnna), Put, [&](auto req, auto cb) { c.mute(req, std::move(cb), "anna", "tool", "issues"); });
    ASSERT_EQ(muted->statusCode(), k200OK) << std::string(muted->body());
    EXPECT_TRUE(list(kAnna)["data"].empty());
    EXPECT_EQ(list(kAnna, "all")["data"][0]["muted"][0], "issues");

    auto gone = call(principal(kAnna), Delete, [&](auto req, auto cb) { c.disconnect(req, std::move(cb)); });
    EXPECT_EQ(gone->statusCode(), k204NoContent);
    auto after = call(principal(kAnna), Get, [&](auto req, auto cb) { c.repos(req, std::move(cb)); });
    EXPECT_EQ(after->statusCode(), k404NotFound);
}
