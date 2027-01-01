#pragma once

#include "platform/module/Feature.hpp"

namespace Features {

Platform::Feature auth();

/// Whether anyone may create an account. Admin invitations do not depend on it.
bool registration_open();

}  // namespace Features
