#include "modules/money/Module.hpp"

#include <chrono>
#include <exception>

#include <drogon/drogon.h>
#include <spdlog/spdlog.h>

#include <nlohmann/json.hpp>

#include "modules/money/Enabled.hpp"
#include "modules/money/jobs/AdvisorJob.hpp"
#include "modules/money/jobs/ParseJob.hpp"
#include "modules/money/jobs/RatesJob.hpp"
#include "platform/config/Config.hpp"
#include "platform/db/Database.hpp"
#include "platform/jobs/Dispatcher.hpp"
#include "platform/jobs/Jobs.hpp"
#include "platform/tasks/Tasks.hpp"

namespace Features {

namespace {

/// The job queue and the event loop are not up when the schedules are added
/// (app/Core.cpp): the first run waits for them, and each tick checks.
constexpr double kFirstRunSec = 60.0;

void register_jobs(Jobs::Dispatcher& d) {
    d.register_handler(Jobs::MoneyRates::kJobType,
                       [](const nlohmann::json& payload) { return Jobs::MoneyRates::process_job(payload); });
    d.register_handler(Jobs::MoneyParse::kJobType,
                       [](const nlohmann::json& payload) { return Jobs::MoneyParse::process_job(payload); });
    d.register_handler(Jobs::MoneyAdvisor::kJobType,
                       [](const nlohmann::json& payload) { return Jobs::MoneyAdvisor::process_job(payload); });
}

void rates_tick() {
    if (!Database::is_initialized() || !Jobs::is_initialized())
        return;
    try {
        Jobs::get().submit(Jobs::MoneyRates::kJobType, nlohmann::json{{"date", "latest"}});
    } catch (const std::exception& e) {
        spdlog::warn("money rates schedule tick failed: {}", e.what());
    }
}

void advisor_tick(int target_hour) {
    if (!Database::is_initialized() || !Jobs::is_initialized())
        return;
    const auto now = std::chrono::system_clock::now();
    const auto day = std::chrono::floor<std::chrono::days>(now);
    const auto hour = std::chrono::duration_cast<std::chrono::hours>(now - day).count();
    if (!Jobs::MoneyAdvisor::tick_due(static_cast<int>(hour), target_hour))
        return;
    const unsigned weekday = std::chrono::weekday(day).iso_encoding();  // 1 = Monday
    try {
        Jobs::MoneyAdvisor::enqueue_weekly(static_cast<int>(weekday), Money::Period::detail::text_of(day));
    } catch (const std::exception& e) {
        spdlog::warn("money advisor schedule tick failed: {}", e.what());
    }
}

void schedule() {
    if (!Core::money_enabled() || !Database::is_initialized())
        return;
    const auto& cfg = Config::get();
    const int rates_hours = cfg.get<int>("money.rates_schedule_hours", "MONEY_RATES_SCHEDULE_HOURS", 0);
    if (rates_hours > 0) {
        spdlog::info("money rates schedule enabled: every {}h", rates_hours);
        Tasks::schedule_recurring("money_rates_schedule", std::chrono::hours(rates_hours), [] { rates_tick(); });
        // And once after startup: deploys can come more often than the period.
        drogon::app().getLoop()->runAfter(kFirstRunSec, [] { rates_tick(); });
    }
    const int hour = cfg.get<int>("money.advisor_hour_utc", "MONEY_ADVISOR_HOUR_UTC", 7);
    if (hour >= 0 && hour <= 23) {
        spdlog::info("money advisor schedule enabled: weekly at {:02d}:00 UTC on each user's weekday", hour);
        Tasks::schedule_recurring("money_advisor_schedule", std::chrono::hours(1), [hour] { advisor_tick(hour); });
        drogon::app().getLoop()->runAfter(kFirstRunSec, [hour] { advisor_tick(hour); });
    }
}

}  // namespace

Platform::Feature money() {
    return {.name = "money",
            .routes = "/api/v1/money,/api/v1/money/*",
            .enabled = &Core::money_enabled,
            .register_jobs = &register_jobs,
            .schedule = &schedule};
}

}  // namespace Features
