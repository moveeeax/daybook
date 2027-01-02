/**
 * @file Http.hpp
 * @brief The seam to GitHub: libcurl in production, scripted in tests.
 */

#pragma once

#include <stdexcept>
#include <string>
#include <utility>
#include <vector>

namespace Github::Http {

struct Response {
    long status = 0;
    std::string body;
};

struct Request {
    std::string method = "GET";  // GET | POST | DELETE
    std::string url;
    std::string body;          // sent when not empty
    std::string content_type;  // empty: no Content-Type header
    std::vector<std::pair<std::string, std::string>> headers;
    long timeout_seconds = 10;
};

/// The request did not complete: DNS, connection, timeout.
struct TransportError : std::runtime_error {
    explicit TransportError(const std::string& what) : std::runtime_error(what) {}
};

class Transport {
public:
    Transport() = default;
    Transport(const Transport&) = delete;
    Transport& operator=(const Transport&) = delete;
    virtual ~Transport() = default;

    /// @throws TransportError when no response arrived.
    virtual Response send(const Request& request) = 0;
};

/// The transport in use: libcurl until a test overrides it.
Transport& transport();

/// Override in tests. nullptr restores libcurl.
void install_for_testing(Transport* transport);

}  // namespace Github::Http
