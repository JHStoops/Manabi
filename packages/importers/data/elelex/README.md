# Spanish level lists (CEFR)

The words of the Spanish course by CEFR level, made from ELELex, a lexicon of the CEFRLex project
by CENTAL, UCLouvain: <https://cental.uclouvain.be/cefrlex/elelex/download/>.

**Licence: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), not the
repository's MIT licence.** The files in this folder may be shared and changed with credit, under
the same licence, and **not for commercial use**. Anyone who wants to use Manabi commercially has
to replace them. Owner decision, 2026-12-23 (#522). The site asks users to cite ELELex; its page
lists the reference article as "forthcoming".

Downloaded 2026-12-23 (that date is the `version` in `manifest.json`; the file carries none). The
importer reads only the files here and makes no network request (FR-233).

| File           | Words |
| -------------- | ----- |
| `A1-words.tsv` | 1256  |
| `A2-words.tsv` | 1643  |
| `B1-words.tsv` | 1371  |
| `B2-words.tsv` | 907   |
| `C1-words.tsv` | 769   |
| `C2-words.tsv` | 1513  |

## Format

- `manifest.json`: version, licence and attribution (stored on every import run, NFR-62), `levels`
  from easiest to hardest, and `readings: false`: Spanish words have no separate reading.
- `<level>-words.tsv`: one base word per line. A phrase is written with spaces (`a través de`). A
  word that is both a noun and a verb (`poder`) is one entry, at the easier level.

## How a word gets its level

ELELex has 14,290 entries, each with the number of textbook and reader texts it occurs in at A1,
A2, B1, B2 and C1. It gives no level itself. Taking the first level a word occurs at would put
_guaraní_ at A1 because of one or two texts, so these rules are used:

1. Counts of the same spelling with different parts of speech are added up.
2. An entry is kept only if it is a plain lowercase word or phrase, and English Wiktionary (the
   kaikki.org extract) has it as a base word with a meaning that is not marked obsolete, archaic,
   dated or historical. 1,267 entries have none, mostly names and tagging errors.
3. Its level is the first at which it has occurred in **3 texts**, counted from A1 up, and at which
   it is common enough. The floor is the Zipf frequency (wordfreq 3.1.1, large Spanish list) of its
   most common form: 3.4 at A1, 3.0 at A2, 2.7 at B1, 2.4 at B2, 2.0 at C1. This moves about 175 words up
   a level or more, such as _orisha_, which three texts of the lower levels use.
4. **C2 is our own choice.** ELELex stops at C1. C2 holds the words that ELELex has only from B2 or
   C1 on, in fewer than 3 texts, with a Zipf frequency of 3.0 or more. Nobody who knows the DELE C2
   exam has checked them.

wordfreq and Wiktionary are only used to choose words; none of their data is in these files.

## Left out by hand

- **Names and brands:** botero, carmelo, castro, catalina, complutense, cristina, gil, holanda, japón, kleenex, leo, llosa, marta, maría, mosso, paco, pepa, tula, vedado, vespa, zapata.
- **Letters:** e, ere, erre, f, r, u, x, xi, ñ.
- **Tagging errors and rare base words of a common form** (_miar_ for _mía_): azular, chocolatero, colorar, comedir, conversacional, datar, do, extremar, fallir, finar, hacendar, haz, lavador, marinar, mas, mentar, miar, normalista, ofrendar, orillar, persiano, preciar, prendar, respectar, salar, sen, señar, skin, solear, sombrar, victimar.
- **Forms of a listed word:** abuela, calentito, cosita, dueña, hija, la, los, nena, novia, perrito, rubia, tuya, éste.
- **Rough or upsetting**, as for Japanese: anal, boludo, cabrón, cholo, chunche, chupacirios, chupatintas, coito, descerebrado, gachupín, gringo, haiga, imbécil, lameculos, matasanos, mear, mierda, milico, picapleitos, pijo, pinche, pornográfico, progre, sudaca, suicidar, suicidio, teta, violación, violar.
- **Numbers, weekdays and months:** ELELex hardly has them, because its tagger writes them as numbers and dates. The ones it has (cero, ciento, dos, marzo, mil, quinta, segunda, seis, siete) are left out so that they do not get a harder level than the rest. All of them, and set phrases such as _por favor_ and _sin embargo_, belong in the pack's supplementary words at A1 or A2 (FR-234, #528).

_nos_ is moved from B1 to A1, where the other pronouns are.

## Things to know when planning lessons

- The lists mix the Spanish of Spain and of Latin America (_coche_ and _carro_, _ordenador_). The
  course teaches Latin American Spanish as its standard (#522).
- _coger_ is vulgar in much of Latin America. Teach it with that warning, and _agarrar_ or _tomar_
  for daily use.
