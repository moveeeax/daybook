#include "modules/health/Module.hpp"

#include <chrono>
#include <ctime>
#include <exception>

#include <spdlog/spdlog.h>

#include <nlohmann/json.hpp>

#include "modules/health/Enabled.hpp"
#include "modules/health/jobs/SyncJob.hpp"
#include "platform/config/Config.hpp"
#include "platform/db/Database.hpp"
#include "platform/jobs/Dispatcher.hpp"
#include "platform/jobs/Jobs.hpp"
#include "platform/tasks/Tasks.hpp"

namespace Features {

namespace {

void register_jobs(Jobs::Dispatcher& d) {
    d.register_handler(Jobs::MifitSync::kJobType,
                       [](const nlohmann::json& payload) { return Jobs::MifitSync::process_job(payload); });
}

/// One round: every linked account not synced in the last half period.
void tick(int window, int hours) {
    if (!Database::is_initialized() || !Jobs::is_initialized())
        return;
    try {
        Jobs::MifitSync::enqueue_recent_for_all(
            window, static_cast<long long>(::time(nullptr)), static_cast<long>(hours) * 3600 / 2);
    } catch (const std::exception& e) {
        spdlog::warn("mifit sync schedule tick failed: {}", e.what());
    }
}

void schedule() {
    // The job queue comes up after the schedules (app/Core.cpp): each tick checks it.
    if (!Core::health_enabled() || !Database::is_initialized())
        return;
    const int hours = Config::get().get<int>("mifit.sync_schedule_hours", "MI_FITNESS_SYNC_SCHEDULE_HOURS", 0);
    if (hours <= 0)
        return;  // opt-in
    const int window = Config::get().get<int>("mifit.sync_window_days", "MI_FITNESS_SYNC_WINDOW_DAYS", 2);
    spdlog::info("mifit sync schedule enabled: every {}h, window {} day(s)", hours, window);
    Tasks::schedule_recurring(
        "mifit_sync_schedule", std::chrono::hours(hours), [window, hours] { tick(window, hours); });
    // And once after startup: deploys can come more often than the period.
    drogon::app().getLoop()->runAfter(60.0, [window, hours] { tick(window, hours); });
}

}  // namespace

Platform::Feature health() {
    return {.name = "health",
            .routes = "/api/v1/health/*",
            .enabled = &Core::health_enabled,
            .register_jobs = &register_jobs,
            .schedule = &schedule};
}

}  // namespace Features
