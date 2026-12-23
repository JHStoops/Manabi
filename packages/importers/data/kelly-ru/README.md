# Russian level lists (CEFR)

The words of the Russian course by CEFR level, made from the Russian list of the Kelly project
(University of Leeds and partners): <https://ssharoff.github.io/kelly/>. Reference: Kilgarriff and
others, _Corpus-based vocabulary lists for language learners for nine languages_, Language Resources
and Evaluation 48 (2014).

**Licence: not the repository's MIT licence.** The Kelly lists are
[CC BY-NC-SA 2.0](https://creativecommons.org/licenses/by-nc-sa/2.0/), which lets an adapted copy use a
later version of the same licence: the files in this folder are
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). They may be shared and changed
with credit, under the same licence, and **not for commercial use**. Anyone who wants to use Manabi
commercially has to replace them.

Downloaded 2026-12-23 (that date is the `version` in `manifest.json`; the file carries none). The
importer reads only the files here and makes no network request.

One word or phrase per line, most used first. Words are spelled with ё.

| A1    | A2    | B1    | B2    | C1    | C2  |
| ----- | ----- | ----- | ----- | ----- | --- |
| 1,064 | 1,129 | 1,729 | 3,672 | 1,470 | 589 |

## How the lists were made

`build.py` makes them; every rule and every word named below is in it. The source has 8,958 rows, each
with a level from A1 to C2.

1. **ё.** The source writes е for ё. A word that Wiktionary spells with ё gets it, except in the few
   where е is right (_небо_, _крест_, _афера_).
2. **Left out:** single forms of a listed word (_мне_, _эту_), half of the abbreviations (_кпрф_,
   _оао_), brands and religious names, sentence frames (_и ... и_), and rough or upsetting words, as
   for Japanese and Spanish. `build.py` prints them by reason.
3. **The other verb of each pair.** The source nearly always has only the imperfective verb
   (_получать_), and a learner needs both. The partner that Wiktionary names joins at the level of the
   listed verb when it is used at least 8 times in a million words (_получить_): 728 verbs. The partners
   of rarer verbs are shown on the word's card but are not taught as words of their own.
4. **Added by hand:** about 190 common words the source lacks, mostly the second word of a family:
   _днём_, _интересно_, _немецкий_, _рад_.
5. **Moved by hand:** about 150 words, mostly small words that every text needs. The source has _с_, _но_
   and _уже_ at A2 and _однако_ at C1.

How often a word is used comes from wordfreq 3.1.1; none of its numbers are in these files. An AI agent
(Claude) chose the words named by hand. No one who teaches Russian has checked them.

## Things to know when planning lessons

- B2 is as large as A1, A2 and B1 together. That is how the source is graded.
- _дети_ and _люди_ are listed beside _ребёнок_ and _человек_, because nothing in the singular shows
  the plural.
