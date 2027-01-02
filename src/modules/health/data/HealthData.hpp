/**
 * @file HealthData.hpp
 * @brief The rows a Xiaomi account brought in, removed in the caller's
 *        transaction: by an unlink that takes the data along, and by the
 *        deletion of the user who linked the account.
 *
 * Raw records and sync bookkeeping are keyed by the Xiaomi account id, not by the user, so a user delete does
 * not reach them through owner_id.
 */

#pragma once

#include <string>

namespace Repositories::HealthData {

/// Deletes the health rows, raw records, sync runs and sync state of
/// @p xiaomi_user_id (may be empty) and of every account @p owner_id linked
/// before: their history is shown together with the current one.
template <typename Txn>
void delete_in(Txn& txn, const std::string& xiaomi_user_id, const std::string& owner_id) {
    auto accounts = txn.exec_params(
        "SELECT external_account FROM health.source WHERE provider = 'mi_fitness' AND owner_id = $2::uuid "
        "UNION SELECT $1::text WHERE $1::text <> ''",
        xiaomi_user_id,
        owner_id);
    for (const auto& row : accounts) {
        // The trigger on health.source takes the raw records and the journal along.
        txn.exec_params("DELETE FROM health.source WHERE provider = 'mi_fitness' AND external_account = $1",
                        row[0].template as<std::string>());
    }
}

}  // namespace Repositories::HealthData
