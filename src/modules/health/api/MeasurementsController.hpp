/**
 * @file MeasurementsController.hpp
 * @brief /api/v1/health/measurements: the caller's girths measured by hand
 *        (waist, chest, hips, neck, arm, thigh, in cm). They need the health
 *        permission but no linked Mi account.
 */

#pragma once

#include <functional>
#include <string>

#include <drogon/HttpController.h>

namespace Api {

using namespace drogon;

class MeasurementsController : public HttpController<MeasurementsController> {
public:
    METHOD_LIST_BEGIN
    ADD_METHOD_TO(MeasurementsController::list, "/api/v1/health/measurements", Get);
    ADD_METHOD_TO(MeasurementsController::create, "/api/v1/health/measurements", Post);
    ADD_METHOD_TO(MeasurementsController::update, "/api/v1/health/measurements/{id}", Patch);
    ADD_METHOD_TO(MeasurementsController::remove, "/api/v1/health/measurements/{id}", Delete);
    METHOD_LIST_END

    using Callback = std::function<void(const HttpResponsePtr&)>;

    void list(const HttpRequestPtr& req, Callback&& callback);
    void create(const HttpRequestPtr& req, Callback&& callback);
    void update(const HttpRequestPtr& req, Callback&& callback, const std::string& id);
    void remove(const HttpRequestPtr& req, Callback&& callback, const std::string& id);
};

}  // namespace Api
