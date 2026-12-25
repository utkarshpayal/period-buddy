import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import { SearchBar } from "../SearchBar";
import { COMMUNITY_CATEGORIES } from "./types";
import { HeaderIconButton, TabHeader } from "../ScreenHeader";
import { Chip } from "../Chip";

/** Title row, the optional search field and the tag/category filter chips. */
export function CommunityHeader({
  search,
  onSearch,
  activeCategory,
  onCategoryChange,
  activeTag,
  onClearTag,
}: {
  /** The submitted search ("" = none). */
  search: string;
  onSearch: (query: string) => void;
  activeCategory: string | null;
  onCategoryChange: (category: string | null) => void;
  activeTag: string | null;
  onClearTag: () => void;
}) {
  const [searchVisible, setSearchVisible] = useState(false);
  const [searchInput, setSearchInput] = useState(search);

  function toggleSearch() {
    // Closing the search also clears it, so the feed goes back to everything.
    if (searchVisible && (searchInput || search)) {
      setSearchInput("");
      onSearch("");
    }
    setSearchVisible(!searchVisible);
  }

  return (
    <View>
      <TabHeader
        title="Community"
        subtitle="Ask, share and support each other."
        right={<HeaderIconButton icon={searchVisible ? "close" : "search"} onPress={toggleSearch} accessibilityLabel={searchVisible ? "Close search" : "Search posts"} />}
      />

      {searchVisible && (
        <View className="px-6 mt-4">
          <SearchBar
            value={searchInput}
            onChangeText={(text) => {
              setSearchInput(text);
              // The clear button empties the field: show everything again.
              if (!text && search) onSearch("");
            }}
            onSubmit={() => onSearch(searchInput)}
            placeholder="Search community posts..."
          />
        </View>
      )}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 24, gap: 8 }}
        className="mt-4"
      >
        {activeTag && (
          <Chip label={`#${activeTag}`} selected trailingIcon="close" onPress={onClearTag} accessibilityLabel={`Clear tag filter ${activeTag}`} />
        )}
        {["All", ...COMMUNITY_CATEGORIES].map((chip) => {
          const isActive = chip === "All" ? activeCategory === null : activeCategory === chip;
          return (
            <Chip key={chip} label={chip} selected={isActive} onPress={() => onCategoryChange(chip === "All" ? null : chip)} />
          );
        })}
      </ScrollView>
    </View>
  );
}
