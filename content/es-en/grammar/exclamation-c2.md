---
key: es:grammar:exclamation-c2
level: C2
pattern: ¡cuán…!, ¡ni que…!
meaning: exclamations of books and of anger
themes:
  - feelings
  - style
  - subjunctive
formation:
  - wordType: how…! (books)
    form: ¡cuán + adjective, adverb!
    example: ¡Cuán breve es la dicha!
  - wordType: as if…! (anger)
    form: ¡ni que + -ra!
    example: ¡Ni que fueras mi padre!
  - wordType: what a lot of; the way…!
    form: ¡la de + noun que…!, ¡lo que + verb!
    example: ¡La de gente que hay!
  - wordType: how… (person)
    form: ¡lo + adjective + que…!
    example: ¡Lo feliz que estaba!
  - wordType: what a…! (irony)
    form: ¡menudo, vaya + noun!
    example: ¡Menuda dicha!
  - wordType: so there! certainly not!
    form: ¡y tanto!, ¡qué va!, ¡ni hablar!
    example: —¿Duele? —¡Y tanto!
  - wordType: woe; if only
    form: ¡ay de…!, ¡así…!, ¡quién…! + -ra
    example: ¡Ay de mí!
detection:
  - - surface: cuán
  - - surface: ni
    - surface: que
    - pos:
        - verb
        - subjunctive
  - - surface: la
    - surface: de
    - pos:
        - noun
    - surface: que
  - - surface: menudo
  - - surface: menuda
related:
  - es:grammar:independent-subjunctive
  - es:grammar:exclamation-review
  - es:grammar:lo-adjective
  - es:grammar:irony-c2
---

**¡Cuán…!** is the short form of **cuánto** before an adjective or adverb. Poems and speeches use it: **¡Cuán breve es la dicha!** "How brief is happiness!" In talk, say **¡Qué breve…!**

**¡Ni que + -ra!** throws back what the other person implies: **¡Ni que fueras mi padre!** "Anyone would think you were my father!" **¡Ni que fuera gratis!** "As if it were free!"

**¡La de + noun + que…!**: a great quantity: **¡La de lágrimas que derramó!** "The tears she shed!"

**¡Lo que + verb!**, **¡Lo + adjective + que…!**: **¡Lo que sufrió! ¡Lo contentos que se pusieron!** The adjective agrees, **lo** does not.

**Answers**: **¡Y tanto!** "You bet!" · **¡Qué va!** "No way!" · **¡Ni hablar!** "Out of the question!"

**¡Ay de…!** threatens or laments: **¡Ay de los vencidos!** "Woe to the defeated!"

**¡Quién pudiera volver!** "If only I could go back!"
