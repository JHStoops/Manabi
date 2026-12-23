---
key: es:grammar:article-instead-possessive
level: A1
pattern: me lavo las manos
meaning: the, where English says my
themes:
  - articles
  - verbs
formation:
  - wordType: your own body
    form: me, te, se + verb + el, la + part
    example: Me lavo las manos.
  - wordType: your own clothes
    form: me, te, se + verb + el, la + clothes
    example: Se pone la chaqueta.
  - wordType: moving a part of the body
    form: verb + el, la + part
    example: Abro la boca.
  - wordType: pain
    form: me duele + el, la + part
    example: Me duele la cabeza.
detection:
  - - pos:
        - pronoun
    - base: lavar
      pos:
        - verb
    - pos:
        - determiner
    - pos:
        - noun
  - - pos:
        - pronoun
    - base: quitar
      pos:
        - verb
    - pos:
        - determiner
    - pos:
        - noun
  - - pos:
        - pronoun
    - base: poner
      pos:
        - verb
    - pos:
        - determiner
    - pos:
        - noun
related:
  - es:grammar:body-article
  - es:grammar:reflexive-verbs
  - es:grammar:me-duele
---

English says "I wash **my** hands". Spanish says **Me lavo las manos**: the small word **me** already tells us whose hands they are, so **las** is enough.

Do this with the body and with the clothes you are wearing:

- Me quito los zapatos. I take off my shoes.
- Ana se pone la chaqueta. Ana puts on her jacket.
- ¿Te duele la espalda? Does your back hurt?

When you move a part of the body, you often need no small word at all: **Cierro los ojos**, "I close my eyes"; **Levanta la mano**, "He raises his hand".

If each person has one, Spanish uses the singular: **Los niños levantan la mano**, "The children raise their hands".

You still need **mi, tu, su** when the thing is not on you: **Mi chaqueta está en el carro**, "My jacket is in the car".
