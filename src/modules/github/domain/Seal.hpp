/**
 * @file Seal.hpp
 * @brief The users' GitHub tokens at rest: libsodium secretbox under a server
 *        key (32 bytes, base64url without padding, github.token_key).
 */

#pragma once

#include <stdexcept>
#include <string>
#include <string_view>

namespace Github::Seal {

struct SealError : std::runtime_error {
    explicit SealError(const std::string& what) : std::runtime_error(what) {}
};

struct Sealed {
    /// base64url of the ciphertext and of the nonce, ready for text columns.
    std::string ciphertext;
    std::string nonce;
};

/// Seals @p plain with a fresh nonce. @throws SealError for a key that is not 32 bytes.
Sealed seal(std::string_view plain, std::string_view key_b64url);

/// Opens what seal() made. @throws SealError for a wrong key or any tampering (no details).
std::string unseal(const Sealed& sealed, std::string_view key_b64url);

}  // namespace Github::Seal
