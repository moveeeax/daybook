#include "app/Features.hpp"

#include "core/account/Module.hpp"
#include "core/auth/Module.hpp"
#include "core/users/Module.hpp"
#include "modules/github/Module.hpp"
#include "modules/health/Module.hpp"
#include "modules/money/Module.hpp"
#include "modules/notes/Module.hpp"
#include "modules/travel/Module.hpp"

namespace Features {

const std::vector<Platform::Feature>& all() {
    static const std::vector<Platform::Feature> features = {
        users(),
        auth(),
        account(),
        notes(),
        health(),
        github(),
        money(),
        travel(),
    };
    return features;
}

}  // namespace Features
