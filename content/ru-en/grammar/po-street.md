---
key: ru:grammar:po-street
level: A2
pattern: по доро́ге, по бульва́ру
meaning: along
themes:
  - prepositions
  - cases
formation:
  - wordType: along, on
    form: по + dative
    example: идти́ по доро́ге
  - wordType: around in
    form: по + dative
    example: е́здить по го́роду
  - wordType: turn
    form: поверну́ть + adverb, на + accusative
    example: поверну́ть на бульва́р
  - wordType: up to
    form: до + genitive
    example: до перекрёстка
detection:
  - - base: по
    - pos:
        - noun
        - dative
  - - base: повернуть
      pos:
        - verb
---

To give directions you need three little words.

- **по** + dative: along a road, or around inside a place.
  **Иди́те по э́той у́лице.** Go along this street. **Мы е́здили по го́роду.** We drove around the city.
- **до** + genitive: as far as. **Иди́те до перекрёстка.** Go as far as the intersection.
- **на** + accusative after **поверну́ть**: **Поверни́те на бульва́р.** Turn onto the boulevard.

**Поверну́ть** is the single act, **повора́чивать** the habit or the process:

- Авто́бус **повора́чивает** на на́шу у́лицу. The bus is turning into our street.
- Маши́на **поверну́ла** на мо́стик. The car turned onto the little bridge.

The command to a stranger: **Иди́те! Поверни́те!** To a friend: **Иди́! Поверни́!**
