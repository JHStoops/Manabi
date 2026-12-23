---
key: es:grammar:dative-passive
level: B2
pattern: se le concedió un premio
meaning: he was given a prize
themes:
  - verbs
  - pronouns
  - style
formation:
  - wordType: somebody was given
    form: se le + verb + thing
    example: Se le concedió un premio.
  - wordType: several things
    form: se le + plural verb
    example: Se le concedieron dos premios.
  - wordType: several people
    form: se les + verb
    example: Se les pagó.
  - wordType: with the name
    form: a + person + se le…
    example: A Ana se le ofreció el puesto.
  - wordType: everyday
    form: le + they-form
    example: Le dieron un premio.
  - wordType: impossible
    form: the person as subject
    example: —
detection:
  - - surface: se
    - surface: le
    - pos:
        - verb
        - preterite
  - - surface: se
    - surface: les
    - pos:
        - verb
        - preterite
  - - surface: se
    - surface: le
    - surface: ha
related:
  - es:grammar:ser-passive-review
  - es:grammar:passive-se-vs-impersonal
  - es:grammar:impersonal-se-review
  - es:grammar:pronoun-redundant
---

"She was offered the job." "We were told to wait." In English the person who **receives** can be the subject. In Spanish never. The person is an **a** person, with **le** or **les**.

In conversation, let "they" do it:

- **Le ofrecieron** el puesto. She was offered the job.
- **Nos dijeron** que esperáramos.

In a report or in the news, use **se + le**:

- **Se le concedió** una beca. He was awarded a grant.
- **Se les pagó** la mitad. They were paid half.
- A los socios **se les ha informado** del cambio. The partners have been informed of the change.

What agrees with the verb is the **thing**: Se le **concedieron dos** premios.

Do not say **Ella fue ofrecida el puesto**. That is the mistake that English speakers make most here. The passive with **ser** works only for the thing: **El puesto le fue ofrecido a ella**, very formal.
