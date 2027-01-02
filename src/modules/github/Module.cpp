#include "modules/github/Module.hpp"

#include <chrono>
#include <exception>

#include <drogon/drogon.h>
#include <spdlog/spdlog.h>

#include <nlohmann/json.hpp>

#include "modules/github/Enabled.hpp"
#include "modules/github/domain/Settings.hpp"
#include "modules/github/jobs/Sync.hpp"
#include "platform/db/Database.hpp"
#include "platform/jobs/Dispatcher.hpp"
#include "platform/jobs/Jobs.hpp"
#include "platform/tasks/Tasks.hpp"

namespace Features {

namespace {

void register_jobs(Jobs::Dispatcher& d) {
    d.register_handler(Github::kSyncJob, [](const nlohmann::json& payload) { return Github::process_sync(payload); });
}

/// A job without an owner: the worker queues one per user whose sync is due.
void tick() {
    if (!Database::is_initialized() || !Jobs::is_initialized())
        return;
    try {
        Jobs::get().submit(Github::kSyncJob, nlohmann::json::object());
    } catch (const std::exception& e) {
        spdlog::warn("github sync tick failed: {}", e.what());
    }
}

void schedule() {
    // The job queue comes up after the schedules (app/Core.cpp): each tick checks it.
    if (!Core::github_enabled() || !Database::is_initialized() || !Github::settings())
        return;
    spdlog::info("github sync enabled: every hour, each user every {} hours", Github::kSyncEveryHours);
    Tasks::schedule_recurring("github_sync_schedule", std::chrono::hours(1), [] { tick(); });
    // And once after startup: deploys can come more often than the period.
    drogon::app().getLoop()->runAfter(60.0, [] { tick(); });
}

}  // namespace

Platform::Feature github() {
    return {.name = "github",
            .public_paths = "/api/v1/github/oauth/callback",
            .routes = "/api/v1/github,/api/v1/github/*",
            .enabled = &Core::github_enabled,
            .register_jobs = &register_jobs,
            .schedule = &schedule};
}

}  // namespace Features
