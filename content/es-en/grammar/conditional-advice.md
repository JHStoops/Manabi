---
key: es:grammar:conditional-advice
level: A2
pattern: yo que tú, deberías
meaning: giving advice
themes:
  - conditions
  - verbs
formation:
  - wordType: if I were you (a friend)
    form: yo que tú, + conditional
    example: Yo que tú, hablaría con ella.
  - wordType: if I were you (polite)
    form: yo que usted, + conditional
    example: Yo que usted, no iría.
  - wordType: in your place
    form: en tu lugar / en su lugar
    example: En tu lugar, yo esperaría.
  - wordType: you should
    form: deberías / debería + infinitive
    example: Deberías descansar.
  - wordType: you could
    form: podrías / podría + infinitive
    example: Podrías pedir ayuda.
detection:
  - - surface: yo
    - surface: que
    - surface: tú
  - - surface: yo
    - surface: que
    - surface: usted
  - - surface: deberías
    - pos:
        - verb
        - infinitive
  - - surface: debería
    - pos:
        - verb
        - infinitive
  - - surface: deberían
    - pos:
        - verb
        - infinitive
related:
  - es:grammar:conditional
  - es:grammar:conditional-irregular
  - es:grammar:necesitar-deber
---

The conditional is the friendly way to give advice.

**Yo que tú** is a short way to say "if I were you". There is no verb in it. The verb that comes next is in the conditional, in the **yo** form.

- Yo que tú, hablaría con el médico. If I were you, I'd talk to the doctor.
- En tu lugar, no diría nada. In your place, I wouldn't say anything.
- Deberías dormir más. You should sleep more.
- Podrías llamar a tu hermana. You could call your sister.

**Debes** is strong, like "you must". **Deberías** is softer, like "you should". Both go with the infinitive, with nothing between them.

To agree or refuse, you can say **Tienes razón** or **No me conviene**, "It's not a good idea for me".

With **usted**, say **yo que usted, debería, podría**.
