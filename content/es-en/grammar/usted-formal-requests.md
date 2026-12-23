---
key: es:grammar:usted-formal-requests
level: A2
pattern: ¿podría decirme…?
meaning: formal requests
themes:
  - questions
  - conditional
  - style
formation:
  - wordType: could you…?
    form: ¿podría + infinitive?
    example: ¿Podría ayudarme?
  - wordType: would you mind…?
    form: ¿le importaría + infinitive?
    example: ¿Le importaría esperar?
  - wordType: would you be so kind…?
    form: ¿sería tan amable de + infinitive?
    example: ¿Sería tan amable de firmar?
  - wordType: I wanted, I would like
    form: quería, quisiera, me gustaría
    example: Quería pedir una cita.
  - wordType: question inside a question
    form: ¿sabe si…?, ¿podría decirme dónde…?
    example: ¿Podría decirme dónde está?
detection:
  - - surface: podría
    - pos:
        - verb
        - infinitive
  - - surface: le
    - surface: importaría
  - - surface: sería
    - surface: tan
    - surface: amable
related:
  - es:grammar:polite-conditional
  - es:grammar:tu-usted
  - es:grammar:commands-usted
  - es:grammar:conditional
---

At an office or on the phone, a plain **¿Dónde está…?** is not wrong, but a longer question sounds kinder.

- ¿Podría decirme dónde está la secretaría? Could you tell me where the secretary's office is?
- ¿Le importaría esperar un momento? Would you mind waiting a moment?
- ¿Sería tan amable de firmar aquí? Would you be so kind as to sign here?

To say what you came for, use the past, which is softer than **quiero**: **Quería renovar mi pasaporte**, "I wanted to renew my passport". **Quisiera** means the same and is more formal.

Inside **¿Podría decirme…?** the question word keeps its accent, and the order does not change: **¿Podría decirme cuánto cuesta?** For a yes or no question, use **si**: **¿Sabe si está abierto?**

Always begin with **Disculpe** or **Buenos días**, and answer with **Muy amable** or **Muchas gracias**.
