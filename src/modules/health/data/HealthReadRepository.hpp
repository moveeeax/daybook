/**
 * @file HealthReadRepository.hpp
 * @brief Health data reads of one Xiaomi account.
 *
 * Postgres builds the JSON (json_agg over a subquery of the health views).
 * Times go out as ISO UTC with +00:00; range bounds are UTC days, compared on
 * timestamptz so that the primary keys are used.
 */

#pragma once

#include <array>
#include <string>
#include <string_view>
#include <utility>

#include <nlohmann/json.hpp>

#include "platform/db/Database.hpp"
#include "platform/db/SqlTime.hpp"

namespace Repositories {

class HealthReadRepository {
public:
    /**
     * @param xiaomi_user_id the account whose rows are read: every query filters
     *        by it. An empty id (no linked account) matches no row.
     */
    explicit HealthReadRepository(std::string xiaomi_user_id) : account_(std::move(xiaomi_user_id)) {}

    struct Dataset {
        std::string_view type;
        std::string_view view;
        std::string_view day;  ///< the column the range is over
        std::string_view columns;
    };

    static constexpr std::array<Dataset, 8> kDatasets = {{
        {"daily_activity",
         "health.daily_activity",
         "date",
         "date::text AS date, steps, distance_m, active_kcal, timezone"},
        {"sleep",
         "health.sleep_sessions",
         "end_at",
         "sleep_id, {start_at}, {end_at}, duration_minutes, time_asleep_minutes, time_awake_minutes, "
         "sleep_score, sleep_score_source, is_nap, timezone, stages"},
        {"heart_rate", "health.heart_rate_samples", "timestamp", "{timestamp}, bpm, sample_type"},
        {"stress", "health.stress_samples", "timestamp", "{timestamp}, stress_score, level"},
        {"spo2", "health.spo2_samples", "timestamp", "{timestamp}, spo2_pct"},
        {"body_measurements",
         "health.body_measurements",
         "timestamp",
         "{timestamp}, weight_kg, bmi, body_fat_pct, muscle_mass_kg, water_pct, bone_mass_kg, "
         "visceral_fat_score, basal_metabolism_kcal, metabolic_age"},
        {"workouts",
         "health.workouts",
         "start_at",
         "workout_id, activity_type, {start_at}, {end_at}, duration_minutes, distance_m, calories_kcal, "
         "avg_heart_rate_bpm, max_heart_rate_bpm, avg_pace_sec_per_km, max_pace_sec_per_km, total_steps"},
        {"abnormal_heart_beat",
         "health.abnormal_heart_beat_events",
         "start_at",
         "event_id, {start_at}, {end_at}, duration_seconds"},
    }};

    static bool is_type(std::string_view type) { return find(type) != nullptr; }

    /// Every row of @p type over the days, oldest first; empty for an unknown type.
    nlohmann::json rows(const std::string& type, const std::string& from, const std::string& to) {
        const Dataset* set = find(type);
        if (set == nullptr)
            return nlohmann::json::array();
        const std::string column(set->day);
        const std::string range = column == "date" ? "date BETWEEN $2::date AND $3::date"
                                                   : column + " >= $2::date::timestamp AT TIME ZONE 'UTC' AND " +
                                                         column + " < ($3::date + 1)::timestamp AT TIME ZONE 'UTC'";
        const std::string sql = "SELECT COALESCE(json_agg(t), '[]'::json)::text FROM (SELECT " +
                                select_list(set->columns) + " FROM " + std::string(set->view) +
                                " WHERE user_id = $1 AND " + range + " ORDER BY " + std::string(set->view) + "." +
                                column + ") t";
        return Database::get().execute_read([&](auto& txn) {
            auto r = txn.exec_params(sql, account_, from, to);
            return nlohmann::json::parse(r[0][0].template as<std::string>());
        });
    }

    /// Bounds and counts per type plus the time of the last sync.
    nlohmann::json coverage() {
        nlohmann::json out = nlohmann::json::object();
        Database::get().execute_read([&](auto& txn) {
            const struct {
                const char* type;
                const char* table;
                const char* column;
            } kTables[] = {
                {"daily_activity", "health.daily_activity", "date"},
                {"sleep", "health.sleep_sessions", "end_at"},
                {"heart_rate", "health.heart_rate_samples", "timestamp"},
                {"stress", "health.stress_samples", "timestamp"},
                {"spo2", "health.spo2_samples", "timestamp"},
                {"body_measurements", "health.body_measurements", "timestamp"},
                {"workouts", "health.workouts", "start_at"},
                {"abnormal_heart_beat", "health.abnormal_heart_beat_events", "start_at"},
            };
            for (const auto& e : kTables) {
                const std::string col(e.column);
                // For timestamptz the date is taken in UTC, not the session zone.
                const std::string day = col == "date" ? col : "(" + col + " AT TIME ZONE 'UTC')";
                auto r = txn.exec_params(
                    "SELECT json_build_object("
                    "'first_date', MIN(" +
                        day +
                        ")::date::text, "
                        "'last_date', MAX(" +
                        day +
                        ")::date::text, "
                        "'records', COUNT(*)) FROM " +
                        std::string(e.table) + " WHERE user_id = $1",
                    account_);
                out[e.type] = nlohmann::json::parse(r[0][0].template as<std::string>());
            }
            auto s = txn.exec_params(
                "SELECT COALESCE(json_object_agg(data_type, " SQL_ISO_UTC("last_sync_at") "), '{}'::json) "
                "FROM sync_state WHERE xiaomi_user_id = $1",
                account_);
            const auto last = nlohmann::json::parse(s[0][0].template as<std::string>());
            for (auto& [type, entry] : out.items()) {
                entry["last_sync_at"] = last.contains(type) ? last[type] : nlohmann::json();
            }
            return 0;
        });
        return out;
    }

    /// RFC 4180 CSV with a header row. A nested value goes out as its JSON text.
    /// A text that a spreadsheet would read as a formula gets a leading quote.
    static std::string to_csv(const nlohmann::json& rows) {
        if (rows.empty())
            return "";
        const auto cell = [](const nlohmann::json& v) {
            if (v.is_null())
                return std::string();
            std::string text = v.is_string() ? v.get<std::string>() : v.dump();
            if (v.is_string() && !text.empty() && std::string_view("=+-@").find(text.front()) != std::string_view::npos)
                text.insert(text.begin(), '\'');
            if (text.find_first_of(",\"\r\n") == std::string::npos)
                return text;
            std::string quoted = "\"";
            for (const char c : text) {
                if (c == '"')
                    quoted += '"';
                quoted += c;
            }
            return quoted + "\"";
        };
        std::string out;
        for (const auto& [key, value] : rows.front().items())
            out += key + ",";
        out.back() = '\n';
        for (const auto& row : rows) {
            for (const auto& [key, value] : row.items())
                out += cell(value) + ",";
            out.back() = '\n';
        }
        return out;
    }

private:
    static const Dataset* find(std::string_view type) {
        for (const auto& set : kDatasets) {
            if (set.type == type)
                return &set;
        }
        return nullptr;
    }

    /// "{start_at}" in a column list becomes the ISO rendering of that column.
    static std::string select_list(std::string_view columns) {
        std::string out(columns);
        for (const char* name : {"start_at", "end_at", "timestamp"}) {
            const std::string marker = "{" + std::string(name) + "}";
            if (const auto at = out.find(marker); at != std::string::npos)
                out.replace(at, marker.size(), Repositories::iso_utc(name, false) + " AS " + name);
        }
        return out;
    }

    std::string account_;
};

}  // namespace Repositories
