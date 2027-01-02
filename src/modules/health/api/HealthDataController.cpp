/**
 * @file HealthDataController.cpp
 * @brief Bodies of HealthDataController. A route works on the caller's own account:
 *        signed in -> permission -> a user account.
 */

#include "modules/health/api/HealthDataController.hpp"

#include <algorithm>
#include <ctime>
#include <exception>
#include <memory>
#include <optional>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>

#include <spdlog/spdlog.h>

#include <nlohmann/json.hpp>

#include "modules/health/Permission.hpp"
#include "modules/health/data/HealthReadRepository.hpp"
#include "modules/health/data/MiAccountRepository.hpp"
#include "modules/health/data/SyncRunRepository.hpp"
#include "modules/health/domain/LinkService.hpp"
#include "modules/health/jobs/SyncJob.hpp"
#include "modules/health/sync/SyncService.hpp"
#include "modules/health/xiaomi/CloudClient.hpp"
#include "modules/health/xiaomi/RegionDetect.hpp"
#include "modules/health/xiaomi/Regions.hpp"
#include "platform/config/Config.hpp"
#include "platform/http/FieldChecks.hpp"
#include "platform/http/Guards.hpp"
#include "platform/http/HandlerSupport.hpp"
#include "platform/http/RequestUtils.hpp"
#include "platform/jobs/Jobs.hpp"
#include "platform/utils/BlockingPool.hpp"
#include "platform/utils/ErrorResponse.hpp"

// Declares `owner`, hence no do/while. A static bearer token has no account.
#define HEALTH_GUARD(req, callback)                                                               \
    API_REQUIRE_OWNER(req, callback, owner);                                                      \
    API_REQUIRE_PERMISSION(req, callback, Health::kUsePermission);                                \
    if (!is_valid_uuid(owner)) {                                                                  \
        callback(ErrorResponse::forbidden("no_user_account", "this route needs a user account")); \
        return;                                                                                   \
    }

namespace Api {

using json = nlohmann::json;

namespace {

/// The caller's link as the API shows it: {status: "none"} without a link,
/// otherwise the repository's status with the Xiaomi id masked.
json account_status_body(const std::string& owner) {
    auto status = Repositories::MiAccountRepository("").status(owner);
    if (!status.has_value()) {
        return json{{"status", "none"}};
    }
    json out = std::move(*status);
    out["account"] = Xiaomi::mask_account_id(out.value("xiaomi_user_id", std::string()));
    out.erase("xiaomi_user_id");
    return out;
}

json parse_body(const HttpRequestPtr& req) {
    return json::parse(std::string(req->body()), nullptr, /*allow_exceptions=*/false);
}

/// The window of a read or a sync: two calendar days, at most 366 apart.
/// Empty when they are not usable.
std::optional<std::pair<long long, long long>> day_range(const std::string& from, const std::string& to) {
    if (!Api::Fields::is_calendar_date(from) || !Api::Fields::is_calendar_date(to) || to < from) {
        return std::nullopt;
    }
    const auto range = Xiaomi::range_to_timestamps(from, to, "cn");
    if (range.second - range.first > 367LL * 86400) {
        return std::nullopt;
    }
    return range;
}

/// A Xiaomi call with the caller's saved sign-in, on the blocking pool; a
/// rotated token is stored. @p fn builds the answer.
template <typename Fn>
void with_cloud(const std::string& owner, HealthDataController::Callback&& callback, Fn fn) {
    const std::string token_key = Xiaomi::Service::token_key_b64();
    if (token_key.empty()) {
        callback(ErrorResponse::service_unavailable("not_configured", "MI_FITNESS_TOKEN_KEY is not set"));
        return;
    }
    auto respond = std::make_shared<HealthDataController::Callback>(std::move(callback));
    const bool queued = Utils::BlockingPool::shared().try_submit([respond, owner, token_key, fn] {
        const auto& reply = *respond;
        Repositories::MiAccountRepository accounts(token_key);
        // The link as it was loaded; a re-link meanwhile is not undone by this login.
        std::string fence;
        try {
            const auto loaded = accounts.load_fenced(owner);
            if (!loaded.has_value()) {
                reply(ErrorResponse::not_found("mi_account"));
                return;
            }
            fence = loaded->rotated_at;
            // A login must not run next to a sync of the account.
            if (Repositories::SyncRunRepository().any_running(loaded->credentials.user_id)) {
                reply(ErrorResponse::conflict("sync_in_progress", "a sync run is in progress, retry later"));
                return;
            }
            Xiaomi::CloudClient client(Xiaomi::Service::transport(),
                                       loaded->credentials,
                                       [&accounts, &owner, &fence](const Xiaomi::Credentials& rotated) {
                                           accounts.store_rotated(owner, rotated, fence);
                                       });
            client.login();
            accounts.mark_ok(owner);
            reply(fn(client, loaded->credentials, accounts));
        } catch (const Xiaomi::MiFitnessAuthError& e) {
            spdlog::warn("health cloud call: auth failure: {}", e.what());
            try {
                // An empty fence: the stored token could not be read at all.
                accounts.mark_reauth_required(
                    owner, "upstream_auth", fence.empty() ? accounts.rotated_at(owner).value_or("") : fence);
            } catch (const std::exception& mark_error) {
                spdlog::warn("health cloud call: failed to record the link status: {}", mark_error.what());
            }
            reply(ErrorResponse::service_unavailable("upstream_auth", "Xiaomi refused the stored credentials"));
        } catch (const std::exception& e) {
            spdlog::warn("health cloud call failed: {}", e.what());
            reply(ErrorResponse::service_unavailable("upstream_unavailable", "Xiaomi did not answer as expected"));
        }
    });
    if (!queued) {
        (*respond)(ErrorResponse::service_unavailable("busy", "too many Xiaomi calls, retry shortly"));
    }
}

}  // namespace

void HealthDataController::detectRegion(const HttpRequestPtr& req, Callback&& callback) {
    HEALTH_GUARD(req, callback);
    with_cloud(owner,
               std::move(callback),
               [owner](Xiaomi::CloudClient& client,
                       const Xiaomi::Credentials& credentials,
                       Repositories::MiAccountRepository& accounts) {
                   const auto region = Xiaomi::detect_region(client, Mifit::Link::detail::today_utc());
                   accounts.set_region(owner, region.value_or(credentials.region), region.has_value());
                   return Response::ok(json{{"data", account_status_body(owner)}});
               });
}

void HealthDataController::probe(const HttpRequestPtr& req, Callback&& callback) {
    HEALTH_GUARD(req, callback);
    const std::string from = req->getParameter("from");
    const std::string to = req->getParameter("to");
    if (!day_range(from, to)) {
        callback(ErrorResponse::bad_request("invalid_range", "from and to must be days, at most 366 apart"));
        return;
    }
    with_cloud(
        owner,
        std::move(callback),
        [from, to](
            Xiaomi::CloudClient& client, const Xiaomi::Credentials& credentials, Repositories::MiAccountRepository&) {
            const auto records = client.fetch_key("steps", from, to, std::nullopt);
            return Response::ok(json{{"data",
                                      {{"account", Xiaomi::mask_account_id(credentials.user_id)},
                                       {"region", credentials.region},
                                       {"records", records.size()}}}});
        });
}

void HealthDataController::data(const HttpRequestPtr& req, Callback&& callback, const std::string& type) {
    HEALTH_GUARD(req, callback);
    if (!Repositories::HealthReadRepository::is_type(type)) {
        callback(ErrorResponse::not_found("data_type"));
        return;
    }
    const std::string from = req->getParameter("from");
    const std::string to = req->getParameter("to");
    if (!day_range(from, to)) {
        callback(ErrorResponse::bad_request("invalid_range", "from and to must be days, at most 366 apart"));
        return;
    }
    const std::string format = req->getParameter("format");
    if (!format.empty() && format != "json" && format != "csv") {
        callback(ErrorResponse::bad_request("invalid_format", "format must be json or csv"));
        return;
    }
    with_repo_errors(callback, "health.data", [&] {
        // A user without a linked account reads nothing.
        const auto account = Repositories::MiAccountRepository("").xiaomi_id_of(owner);
        const json rows = Repositories::HealthReadRepository(account.value_or("")).rows(type, from, to);
        if (format != "csv") {
            callback(Response::ok(json{{"data", rows}}));
            return;
        }
        auto resp = HttpResponse::newHttpResponse();
        resp->setContentTypeString("text/csv; charset=utf-8");
        resp->addHeader("Content-Disposition", "attachment; filename=\"" + type + ".csv\"");
        resp->setBody(Repositories::HealthReadRepository::to_csv(rows));
        callback(resp);
    });
}

void HealthDataController::coverage(const HttpRequestPtr& req, Callback&& callback) {
    HEALTH_GUARD(req, callback);
    with_repo_errors(callback, "health.coverage", [&] {
        const auto account = Repositories::MiAccountRepository("").xiaomi_id_of(owner);
        callback(Response::ok(json{{"data", Repositories::HealthReadRepository(account.value_or("")).coverage()}}));
    });
}

void HealthDataController::accountStatus(const HttpRequestPtr& req, Callback&& callback) {
    HEALTH_GUARD(req, callback);
    with_repo_errors(callback, "health.account", [&] {
        callback(Response::ok(json{{"data", account_status_body(owner)}}));
    });
}

void HealthDataController::linkStart(const HttpRequestPtr& req, Callback&& callback) {
    HEALTH_GUARD(req, callback);
    try {
        const auto started = Mifit::Link::start(owner);
        callback(Response::created(json{{"data",
                                         {{"link_id", started.link_id},
                                          {"qr_png_base64", started.qr_png_base64},
                                          {"confirm_url", started.confirm_url},
                                          {"expires_in_seconds", started.expires_in_seconds}}}}));
    } catch (const Mifit::Link::NotConfigured&) {
        callback(ErrorResponse::service_unavailable("not_configured", "MI_FITNESS_TOKEN_KEY is not set"));
    } catch (const Mifit::Link::RateLimited&) {
        callback(ErrorResponse::too_many_requests(static_cast<int>(Mifit::Link::kStartWindowSeconds)));
    } catch (const std::exception& e) {
        spdlog::warn("mi link start failed: {}", e.what());
        callback(ErrorResponse::service_unavailable("upstream_unavailable", "Xiaomi sign-in is not available now"));
    }
}

void HealthDataController::linkStep(const HttpRequestPtr& req, Callback&& callback, const std::string& link_id) {
    HEALTH_GUARD(req, callback);
    // A step long-polls Xiaomi and, on the confirmation, logs in and probes the
    // regions: it runs on the blocking pool, not on an IO thread.
    auto respond = std::make_shared<Callback>(std::move(callback));
    const bool queued = Utils::BlockingPool::shared().try_submit([respond, owner, link_id] {
        const Callback& reply = *respond;
        try {
            const auto step = Mifit::Link::step(owner, link_id);
            json data{{"state", "pending"}};
            if (step.state == Mifit::Link::State::Linked) {
                data["state"] = "linked";
                // First data for the new link. A failure to enqueue is not a
                // failure to link.
                try {
                    const int window =
                        Config::get().get<int>("mifit.sync_window_days", "MI_FITNESS_SYNC_WINDOW_DAYS", 2);
                    Repositories::MiAccountRepository accounts("");
                    Jobs::MifitSync::enqueue_recent(
                        {owner, accounts.xiaomi_id_of(owner).value_or(""), accounts.region_of(owner).value_or("cn")},
                        window,
                        static_cast<long long>(::time(nullptr)));
                } catch (const std::exception& e) {
                    spdlog::warn("mi link: first sync was not enqueued: {}", e.what());
                }
            } else if (step.state == Mifit::Link::State::Failed) {
                data["state"] = "failed";
                data["error"] = step.error_code;
            }
            reply(Response::ok(json{{"data", data}}));
        } catch (const Mifit::Link::LinkNotFound&) {
            reply(ErrorResponse::not_found("link_attempt"));
        } catch (const std::exception& e) {
            spdlog::error("health.linkStep failed: {}", e.what());
            reply(ErrorResponse::internal_error());
        }
    });
    if (!queued) {
        // Nothing was asked of Xiaomi: the attempt is untouched, the page polls again.
        (*respond)(Response::ok(json{{"data", {{"state", "pending"}}}}));
    }
}

void HealthDataController::accountUnlink(const HttpRequestPtr& req, Callback&& callback) {
    HEALTH_GUARD(req, callback);
    // The body is optional; without it the data stays.
    bool delete_data = false;
    if (!req->body().empty()) {
        const json body = parse_body(req);
        if (body.is_discarded() || !body.is_object() ||
            (body.contains("delete_data") && !body["delete_data"].is_boolean())) {
            callback(ErrorResponse::bad_request("invalid_body", "delete_data must be a boolean"));
            return;
        }
        delete_data = body.value("delete_data", false);
    }
    with_repo_errors(callback, "health.unlink", [&] {
        Repositories::MiAccountRepository accounts("");
        const auto linked = accounts.xiaomi_id_of(owner);
        // A running sync of this account writes rows and may write a rotated token.
        if (linked.has_value() && Repositories::SyncRunRepository().any_running(*linked)) {
            callback(ErrorResponse::conflict("sync_in_progress", "a sync run is in progress, retry later"));
            return;
        }
        if (!accounts.unlink(owner, delete_data)) {
            callback(ErrorResponse::not_found("mi_account"));
            return;
        }
        callback(Response::ok(json{{"message", "Mi account unlinked"}}));
    });
}

void HealthDataController::accountPatch(const HttpRequestPtr& req, Callback&& callback) {
    HEALTH_GUARD(req, callback);
    const json body = parse_body(req);
    if (body.is_discarded() || !body.is_object() || !body.contains("region") || !body["region"].is_string()) {
        callback(ErrorResponse::bad_request("invalid_body", "body must carry region"));
        return;
    }
    const std::string region = body["region"].get<std::string>();
    if (region.empty() || !Xiaomi::is_known_region(region)) {
        callback(ErrorResponse::bad_request("unknown_region", "region must be one of ru, cn, de, i2, sg, us"));
        return;
    }
    with_repo_errors(callback, "health.region", [&] {
        if (!Repositories::MiAccountRepository("").set_region(owner, region, true)) {
            callback(ErrorResponse::not_found("mi_account"));
            return;
        }
        callback(Response::ok(json{{"data", account_status_body(owner)}}));
    });
}

void HealthDataController::syncEnqueue(const HttpRequestPtr& req, Callback&& callback) {
    HEALTH_GUARD(req, callback);
    const json body = parse_body(req);
    if (body.is_discarded() || !body.is_object() || !body.contains("from") || !body.contains("to") ||
        !body["from"].is_string() || !body["to"].is_string()) {
        callback(ErrorResponse::bad_request("invalid_body", "body must carry from and to as YYYY-MM-DD"));
        return;
    }
    const std::string from = body["from"].get<std::string>();
    const std::string to = body["to"].get<std::string>();
    // One run holds the account's sync slot until it ends, hence the limit.
    if (!day_range(from, to)) {
        callback(ErrorResponse::bad_request("invalid_range", "from and to must be days, at most 366 apart"));
        return;
    }
    std::vector<std::string> data_types = Sync::kAllDataTypes;
    if (body.contains("data_types")) {
        if (!body["data_types"].is_array() || body["data_types"].empty()) {
            callback(ErrorResponse::bad_request("invalid_data_types", "data_types must be a non-empty array"));
            return;
        }
        data_types.clear();
        for (const auto& item : body["data_types"]) {
            const std::string type = item.is_string() ? item.get<std::string>() : std::string();
            const bool known =
                std::find(Sync::kAllDataTypes.begin(), Sync::kAllDataTypes.end(), type) != Sync::kAllDataTypes.end();
            if (!known || std::find(data_types.begin(), data_types.end(), type) != data_types.end()) {
                callback(ErrorResponse::bad_request("invalid_data_types", "data_types must be distinct known types"));
                return;
            }
            data_types.push_back(type);
        }
    }
    with_repo_errors(callback, "health.sync", [&] {
        Repositories::MiAccountRepository accounts("");
        const auto account = accounts.xiaomi_id_of(owner);
        if (!account.has_value()) {
            callback(ErrorResponse::conflict("not_linked", "no Mi account is linked"));
            return;
        }
        if (!Jobs::is_initialized()) {
            callback(ErrorResponse::service_unavailable("queue_unavailable"));
            return;
        }
        const long run_id = Jobs::MifitSync::submit(owner, *account, from, to, data_types);
        auto resp = Response::ok(json{{"data", {{"run_id", run_id}, {"status", "queued"}}}});
        resp->setStatusCode(k202Accepted);
        callback(resp);
    });
}

void HealthDataController::syncStatus(const HttpRequestPtr& req, Callback&& callback, const std::string& id) {
    HEALTH_GUARD(req, callback);
    long run_id = 0;
    try {
        std::size_t consumed = 0;
        run_id = std::stol(id, &consumed);
        if (consumed != id.size() || run_id <= 0) {
            throw std::invalid_argument("trailing garbage");
        }
    } catch (const std::exception&) {
        callback(ErrorResponse::bad_request("invalid_id", "run id must be a positive integer"));
        return;
    }
    with_repo_errors(callback, "health.syncStatus", [&] {
        // A run is visible to the account it belongs to and to nobody else.
        const auto account = Repositories::MiAccountRepository("").xiaomi_id_of(owner);
        std::optional<json> row;
        if (account.has_value()) {
            row = Repositories::SyncRunRepository().get(run_id, *account);
        }
        if (!row.has_value()) {
            callback(ErrorResponse::not_found("sync_run"));
            return;
        }
        callback(Response::ok(json{{"data", *row}}));
    });
}

}  // namespace Api
