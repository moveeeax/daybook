/**
 * @file Llm.hpp
 * @brief Settings of the LLM the money module talks to (MONEY_LLM_*), read by
 *        the worker for its jobs and by the API to say whether they are set up.
 */

#pragma once

#include <optional>
#include <string>

#include "modules/money/domain/Chat.hpp"
#include "platform/config/Config.hpp"

namespace Money::Llm {

/// The provider settings with @p prompt, or nullopt when base URL, key, model
/// or the prompt is empty or the base URL is not http(s).
inline std::optional<Chat::Settings> settings_with(std::string prompt) {
    const auto& cfg = Config::get();
    Chat::Settings s;
    s.base_url = cfg.get<std::string>("money.llm.base_url", "MONEY_LLM_BASE_URL", "");
    s.api_key = cfg.get<std::string>("money.llm.api_key", "MONEY_LLM_API_KEY", "");
    s.model = cfg.get<std::string>("money.llm.model", "MONEY_LLM_MODEL", "");
    s.prompt = std::move(prompt);
    s.timeout_seconds = cfg.get<long>("money.llm.timeout_seconds", "MONEY_LLM_TIMEOUT_SECONDS", 60);
    s.max_tokens = cfg.get<int>("money.llm.max_tokens", "MONEY_LLM_MAX_TOKENS", 2500);
    while (!s.base_url.empty() && s.base_url.back() == '/') {
        s.base_url.pop_back();
    }
    const bool http = s.base_url.rfind("https://", 0) == 0 || s.base_url.rfind("http://", 0) == 0;
    if (!http || s.api_key.empty() || s.model.empty() || s.prompt.empty()) {
        return std::nullopt;
    }
    if (s.timeout_seconds < 5) {
        s.timeout_seconds = 5;
    }
    if (s.max_tokens < 100) {
        s.max_tokens = 100;
    }
    return s;
}

inline std::optional<Chat::Settings> parse_settings() {
    if (!Config::is_initialized()) {
        return std::nullopt;
    }
    return settings_with(Config::get().get<std::string>("money.llm.prompt_parse", "MONEY_LLM_PROMPT_PARSE", ""));
}

/// The advisor settings: the same provider, its own prompt.
inline std::optional<Chat::Settings> advisor_settings() {
    if (!Config::is_initialized()) {
        return std::nullopt;
    }
    return settings_with(Config::get().get<std::string>("money.llm.prompt_advisor", "MONEY_LLM_PROMPT_ADVISOR", ""));
}

/// The model for receipt photos: MONEY_LLM_MODEL_VISION when set, else the main model.
inline std::string vision_model(const Chat::Settings& s) {
    if (!Config::is_initialized()) {
        return s.model;
    }
    const std::string v = Config::get().get<std::string>("money.llm.model_vision", "MONEY_LLM_MODEL_VISION", "");
    return v.empty() ? s.model : v;
}

}  // namespace Money::Llm
