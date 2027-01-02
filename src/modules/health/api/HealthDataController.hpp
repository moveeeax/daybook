/**
 * @file HealthDataController.hpp
 * @brief /api/v1/health: the caller's own Xiaomi account (QR link, region,
 *        unlink), syncing its Mi Fitness data and reading it. Every route asks
 *        for the health permission; a switched-off module answers 404 before it.
 */

#pragma once

#include <functional>
#include <string>

#include <drogon/HttpController.h>

namespace Api {

using namespace drogon;

class HealthDataController : public HttpController<HealthDataController> {
public:
    METHOD_LIST_BEGIN
    ADD_METHOD_TO(HealthDataController::accountStatus, "/api/v1/health/account", Get);
    ADD_METHOD_TO(HealthDataController::accountPatch, "/api/v1/health/account", Patch);
    ADD_METHOD_TO(HealthDataController::accountUnlink, "/api/v1/health/account", Delete);
    ADD_METHOD_TO(HealthDataController::linkStart, "/api/v1/health/account/link", Post);
    ADD_METHOD_TO(HealthDataController::linkStep, "/api/v1/health/account/link/{link_id}", Get);
    ADD_METHOD_TO(HealthDataController::detectRegion, "/api/v1/health/account/detect-region", Post);
    ADD_METHOD_TO(HealthDataController::probe, "/api/v1/health/probe", Get);
    ADD_METHOD_TO(HealthDataController::data, "/api/v1/health/data/{type}", Get);
    ADD_METHOD_TO(HealthDataController::coverage, "/api/v1/health/coverage", Get);
    ADD_METHOD_TO(HealthDataController::syncEnqueue, "/api/v1/health/sync", Post);
    ADD_METHOD_TO(HealthDataController::syncStatus, "/api/v1/health/sync/{id}", Get);
    METHOD_LIST_END

    using Callback = std::function<void(const HttpResponsePtr&)>;

    void accountStatus(const HttpRequestPtr& req, Callback&& callback);
    void accountPatch(const HttpRequestPtr& req, Callback&& callback);
    void accountUnlink(const HttpRequestPtr& req, Callback&& callback);
    void linkStart(const HttpRequestPtr& req, Callback&& callback);
    void linkStep(const HttpRequestPtr& req, Callback&& callback, const std::string& link_id);
    void detectRegion(const HttpRequestPtr& req, Callback&& callback);
    void probe(const HttpRequestPtr& req, Callback&& callback);
    void data(const HttpRequestPtr& req, Callback&& callback, const std::string& type);
    void coverage(const HttpRequestPtr& req, Callback&& callback);
    void syncEnqueue(const HttpRequestPtr& req, Callback&& callback);
    void syncStatus(const HttpRequestPtr& req, Callback&& callback, const std::string& id);
};

}  // namespace Api
