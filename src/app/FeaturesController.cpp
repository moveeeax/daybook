#include "app/FeaturesController.hpp"

#include <nlohmann/json.hpp>

#include "app/Features.hpp"
#include "core/auth/Module.hpp"
#include "platform/http/FeatureSwitch.hpp"
#include "platform/utils/ErrorResponse.hpp"

namespace Api {

void FeaturesController::list(const HttpRequestPtr&, std::function<void(const HttpResponsePtr&)>&& callback) {
    auto disabled = middleware::disabled_features(Features::all());
    // Not a module: the SPA hides the sign-up page by this name.
    if (!Features::registration_open())
        disabled.emplace_back("registration");
    callback(Response::ok({{"data", {{"disabled", disabled}}}}));
}

}  // namespace Api
