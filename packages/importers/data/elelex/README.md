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
| `A1-words.tsv` | 1287  |
| `A2-words.tsv` | 1647  |
| `B1-words.tsv` | 1361  |
| `B2-words.tsv` | 905   |
| `C1-words.tsv` | 763   |
| `C2-words.tsv` | 1498  |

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
   dated or historical. 1,267 entries have none, mostly names and tagging errors. The ones with 3 texts or more were read one by one, because Wiktionary lists some common words only as a form of another word (_muy_ of _mucho_); see "Put back by hand".
3. Its level is the first at which it has occurred in **3 texts**, counted from A1 up, and at which
   it is common enough. The floor is the Zipf frequency (wordfreq 3.1.1, large Spanish list) of its
   most common form: 3.4 at A1, 3.0 at A2, 2.7 at B1, 2.4 at B2, 2.0 at C1. This moves about 175 words up
   a level or more, such as _orisha_, which three texts of the lower levels use.
4. **C2 is our own choice.** ELELex stops at C1. C2 holds the words that ELELex has only from B2 or
   C1 on, in fewer than 3 texts, with a Zipf frequency of 3.0 or more. Nobody who knows the DELE C2
   exam has checked them.

wordfreq and Wiktionary are only used to choose words; none of their data is in these files.

## Left out by hand

- **Names and brands:** botero, carmelo, castro, catalina, complutense, córdoba, cristina, cristino, cuba, gil, holanda, japón, kleenex, leo, llosa, marta, maría, michelín, mosso, paco, pascual, pepa, pinzón, tula, vedado, vespa, zapata.
- **Letters:** e, ere, erre, f, r, u, x, xi, ñ.
- **Tagging errors and rare base words of a common form** (_miar_ for _mía_, _embargo_ from _sin embargo_): aceituno, azular, ca, chocolatero, colorar, comedir, conversacional, cuadrar, cuelga, datar, deja, dejo, do, embargo, extremar, fallir, finar, grita, habla, hacendar, haz, iguala, lavador, lindar, manuscribir, marinar, mas, mentar, miar, mir, mira, mu, muera, normalista, ofrendar, orillar, persiano, preciar, prendar, quedo, respectar, salar, sen, señar, skin, solear, sombrar, tardo, toca, través, va, ve, venga, victimar, visar.
- **Forms of a listed word:** abuela, calentito, cosita, dueña, hija, la, los, nena, novia, perrito, rubia, tuya, éste.
- **Rough or upsetting**, as for Japanese: anal, boludo, cabrón, cholo, chunche, chupacirios, chupatintas, coito, descerebrado, gachupín, gringo, haiga, idiota, imbécil, lameculos, mariquita, matasanos, mear, mierda, milico, picapleitos, pijo, pinche, pornográfico, progre, sudaca, suicidar, suicidio, tarado, teta, violación, violar, yanqui.
- **Numbers, weekdays and months:** ELELex hardly has them, because its tagger writes them as numbers and dates. The ones it has (cero, ciento, dos, marzo, mil, quinta, segunda, seis, siete) are left out so that they do not get a harder level than the rest. All of them belong in the pack's supplementary words at A1 or A2 (FR-234, #528).

## Put back by hand

A1: muy, tu, gran, ellos, fin, vacaciones, ti, lindo, peor, vosotros, quizás, eso, video; A2: bici, frijol, chau, chompa, tutear, amueblar, beige, mesita, chofer; B1: ceviche, guion, cabaret, picnic, juntos, cactus, uy, soroche, cualquier; B2: finanzas, manicura, hierbabuena; C1: nochevieja. _video_, _frijol_, _guion_ and _chofer_ are the Latin American or current spellings of
ELELex's _vídeo_, _fríjol_, _guión_ and _chófer_. _sin embargo_ (A2) stands in for _embargo_.

## Moved by hand

Everyday words that few of the texts happen to use, and words whose count is split by the tagger:
_nos_ to A1, _tercero_ from C1 to A1, _cuarto_ from A2 to A1, _como_ from B1 to A1, _cómo_, _domingo_, _otoño_, _menor_, _doler_, _izquierda_, _derecha_, _quien_, _sueño_, _sed_, _cumpleaños_, _temprano_, _té_ and _jugo_ from A2 to A1, _celular_ from A2 to A1, _tuyo_ from A2 to A1, _suyo_ from A2 to A1, _papa_ from B1 to A1, _esto_ from A2 to A1, _incluir_ from A2 to A1, _destruir_ from A2 to A1, _lavar_ from A2 to A1, _encima_ from B1 to A2, _debajo_ from B2 to A2, _tercio_ from B2 to A2, _cualquier_ from B1 to A2, _votar_ from B1 to A2, _protestar_ from B1 to A2, _ojalá_ from B2 to B1, _triple_ from C2 to B2, _consiguiente_ from C2 to B2 (#528), _nariz_ from B1 to A2, _cuchillo_ from B1 to A2, _cuchara_ from B2 to A2, _tenedor_ from B2 to A2, _servilleta_ from B2 to A2, _toalla_ from B1 to A2, _lápiz_ from B1 to A2, _calcetín_ from B1 to A2, _abrigo_ from B1 to A2, _zanahoria_ from B1 to A2, _lechuga_ from B1 to A2, _cerdo_ from B1 to A2, _pato_ from C1 to A2, _conejo_ from C1 to A2, _rodilla_ from B1 to A2, _plátano_ from B1 to A2, _cual_ from C2 to B1, _a través de_ from C1 to B1, _oveja_ from B2 to B1, _cocaína_ from A1 to B2.

## Common words that are still missing

ELELex has almost none of these, so they belong in the pack's supplementary words too (#528):
question words (_cuál_, _cuándo_, _dónde_), set phrases (_gracias_, _por favor_, _buenos días_), and
the Latin American word _computadora_ (the lists have _ordenador_ at A1 and _computador_ at B1).

## Things to know when planning lessons

- The lists mix the Spanish of Spain and of Latin America (_coche_ and _carro_, _ordenador_). The
  course teaches Latin American Spanish as its standard (#522).
- _concha_ (B1, shell) is vulgar in Argentina, Uruguay and Chile. Teach it with that warning.
- _coger_ is vulgar in much of Latin America. Teach it with that warning, and _agarrar_ or _tomar_
  for daily use.
