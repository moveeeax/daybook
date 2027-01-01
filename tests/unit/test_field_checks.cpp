#include <string>

#include <gtest/gtest.h>

#include <nlohmann/json.hpp>

#include "platform/db/LikePattern.hpp"
#include "platform/http/FieldChecks.hpp"

using nlohmann::json;

TEST(LikePattern, EscapesTheWildcards) {
    EXPECT_EQ(Repositories::escape_like(R"(50%_a\b)"), R"(50\%\_a\\b)");
}

TEST(FieldChecks, ACalendarDayMustExist) {
    EXPECT_TRUE(Api::Fields::is_calendar_date("2028-02-29"));
    EXPECT_FALSE(Api::Fields::is_calendar_date("2027-02-29"));
    EXPECT_FALSE(Api::Fields::is_calendar_date("2027-13-01"));
    EXPECT_FALSE(Api::Fields::is_calendar_date("1899-12-31"));
    EXPECT_FALSE(Api::Fields::is_calendar_date("2027-1-1"));
}

TEST(FieldChecks, TextIsMeasuredInCharacters) {
    Api::Validation::Errors errs;
    Api::Fields::text_length(errs, json{{"title", "Мир"}}, "title", 1, 3);
    EXPECT_FALSE(errs.any());
    Api::Fields::text_length(errs, json{{"title", "Миры"}}, "title", 1, 3);
    EXPECT_TRUE(errs.any());
}

TEST(FieldChecks, APatchTellsAbsentFromNull) {
    EXPECT_FALSE(Api::Fields::patch_text(json::object(), "date").has_value());
    const auto cleared = Api::Fields::patch_text(json{{"date", nullptr}}, "date");
    ASSERT_TRUE(cleared.has_value());
    EXPECT_FALSE(cleared->has_value());
    EXPECT_EQ(Api::Fields::patch_text(json{{"date", "2027-01-01"}}, "date")->value(), "2027-01-01");
}
