/**
 * @file Rows.hpp
 * @brief JSON-in-SQL: a SELECT shaped like the API answer, returned as JSON.
 */

#pragma once

#include <optional>
#include <string>
#include <utility>

#include <nlohmann/json.hpp>

namespace Repositories::Travel::Rows {

/// One JSON object (row_to_json) of the first row of @p sql, or nullopt
/// when @p sql returns no row.
template <typename Txn, typename... Args>
std::optional<nlohmann::json> one(Txn& txn, const std::string& sql, Args&&... args) {
    auto r = txn.exec_params("SELECT row_to_json(t) FROM (" + sql + ") t", std::forward<Args>(args)...);
    if (r.empty()) {
        return std::nullopt;
    }
    return nlohmann::json::parse(r[0][0].template as<std::string>());
}

/// A JSON array (json_agg) of the rows of @p sql, in its order; [] when
/// there are none.
template <typename Txn, typename... Args>
nlohmann::json many(Txn& txn, const std::string& sql, Args&&... args) {
    auto r =
        txn.exec_params("SELECT COALESCE(json_agg(t), '[]'::json) FROM (" + sql + ") t", std::forward<Args>(args)...);
    return nlohmann::json::parse(r[0][0].template as<std::string>());
}

}  // namespace Repositories::Travel::Rows
