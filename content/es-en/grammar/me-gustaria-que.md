---
key: es:grammar:me-gustaria-que
level: B1
pattern: me gustaría que vinieras
meaning: I would like you to
themes:
  - subjunctive
  - conditional
  - feelings
formation:
  - wordType: one person
    form: me gustaría + infinitive
    example: Me gustaría ir.
  - wordType: two people
    form: me gustaría que + past subjunctive
    example: Me gustaría que vinieras.
  - wordType: others
    form: me encantaría que, preferiría que, sería bueno que
    example: Preferiría que esperaras.
  - wordType: would you mind if
    form: ¿te importaría que + past subjunctive?
    example: ¿Te importaría que fumara?
  - wordType: would you mind doing
    form: ¿te importaría + infinitive?
    example: ¿Te importaría abrir?
detection:
  - - surface: gustaría
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: encantaría
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: preferiría
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: importaría
    - surface: que
related:
  - es:grammar:polite-conditional
  - es:grammar:querer-que
  - es:grammar:imperfect-subjunctive
  - es:grammar:conditional-polite-past
---

**Quiero que vengas** is clear, but a little strong. Wrap it in the conditional:

- Me gustaría que vinieras. I would like you to come.
- Me encantaría que fuéramos amigos. I'd love us to be friends.
- Preferiría que no se lo dijeras a nadie. I'd rather you didn't tell anyone.

After a conditional, the subjunctive is the **past** one: **vinieras**, not **vengas**. It does not speak about the past at all.

To ask for permission or a favor:

- ¿Te importaría que abriera la ventana? Would you mind if I opened the window? (I open it)
- ¿Te importaría abrir la ventana? Would you mind opening the window? (you open it)

Be careful with the answer: **No, claro que no** means "Go ahead".

If you are both the one who wishes and the one who acts, the infinitive is enough: **Me gustaría ir**.
