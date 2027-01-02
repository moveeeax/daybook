/**
 * @file Http.cpp
 * @brief The libcurl transport. Redirects are not followed: the token must not
 *        travel to wherever a response points.
 */

#include "modules/github/domain/Http.hpp"

#include <cstddef>
#include <memory>

#include <curl/curl.h>

#include "platform/utils/CurlInit.hpp"

namespace Github::Http {

namespace {

/// A page of 20 repositories is a few tens of kilobytes.
constexpr std::size_t kMaxResponseBytes = 8 * 1024 * 1024;

std::size_t append_body(char* data, std::size_t size, std::size_t nmemb, void* user) {
    auto* body = static_cast<std::string*>(user);
    if (body->size() + size * nmemb > kMaxResponseBytes)
        return 0;
    body->append(data, size * nmemb);
    return size * nmemb;
}

class CurlTransport : public Transport {
public:
    Response send(const Request& request) override {
        Utils::ensure_curl_init();
        std::unique_ptr<CURL, void (*)(CURL*)> handle(::curl_easy_init(), ::curl_easy_cleanup);
        if (!handle)
            throw TransportError("curl_easy_init failed");

        ::curl_slist* list = nullptr;
        for (const auto& [name, value] : request.headers)
            list = ::curl_slist_append(list, (name + ": " + value).c_str());
        if (!request.content_type.empty())
            list = ::curl_slist_append(list, ("Content-Type: " + request.content_type).c_str());
        const std::unique_ptr<::curl_slist, void (*)(::curl_slist*)> guard(list, ::curl_slist_free_all);

        Response response;
        ::curl_easy_setopt(handle.get(), CURLOPT_URL, request.url.c_str());
        ::curl_easy_setopt(handle.get(), CURLOPT_WRITEFUNCTION, append_body);
        ::curl_easy_setopt(handle.get(), CURLOPT_WRITEDATA, &response.body);
        ::curl_easy_setopt(handle.get(), CURLOPT_TIMEOUT, request.timeout_seconds);
        ::curl_easy_setopt(handle.get(), CURLOPT_NOSIGNAL, 1L);
        ::curl_easy_setopt(handle.get(), CURLOPT_FOLLOWLOCATION, 0L);
        if (list != nullptr)
            ::curl_easy_setopt(handle.get(), CURLOPT_HTTPHEADER, list);
        if (request.method != "GET" && request.method != "POST")
            ::curl_easy_setopt(handle.get(), CURLOPT_CUSTOMREQUEST, request.method.c_str());
        if (request.method == "POST")
            ::curl_easy_setopt(handle.get(), CURLOPT_POST, 1L);
        if (!request.body.empty() || request.method == "POST") {
            ::curl_easy_setopt(handle.get(), CURLOPT_POSTFIELDS, request.body.c_str());
            ::curl_easy_setopt(handle.get(), CURLOPT_POSTFIELDSIZE, static_cast<long>(request.body.size()));
        }
        const CURLcode rc = ::curl_easy_perform(handle.get());
        if (rc != CURLE_OK)
            throw TransportError(std::string("request failed: ") + ::curl_easy_strerror(rc));
        ::curl_easy_getinfo(handle.get(), CURLINFO_RESPONSE_CODE, &response.status);
        return response;
    }
};

Transport*& override_slot() {
    static Transport* slot = nullptr;
    return slot;
}

}  // namespace

Transport& transport() {
    static CurlTransport curl;
    return override_slot() ? *override_slot() : curl;
}

void install_for_testing(Transport* transport) {
    override_slot() = transport;
}

}  // namespace Github::Http
