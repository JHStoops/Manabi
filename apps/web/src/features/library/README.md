# library feature

The Library tab's screens: the kanji and kana grid (`CharacterLibraryPage`, windowed by
`VirtualGrid`), the vocabulary list (`VocabularyPage`, one row per word in the same grid; both
lists page through `GET /items` with `itemList.ts`), the kanji and word detail pages, and the
grammar reference and point pages. `ItemTile` shows an item with its stage ring and stage name
(FR-102) on every screen.
