---
key: es:grammar:movement-verbs-c2
level: C2
pattern: subió corriendo, cruzó a nado
meaning: Spanish says where, then how
themes:
  - verbs
  - place
  - style
formation:
  - wordType: run up, swim across
    form: subir, cruzar + gerund
    example: subió corriendo
  - wordType: on foot, by swimming
    form: a pie, a nado, a caballo, a gatas, a tientas
    example: cruzó a nado
  - wordType: 'in: in with a jump'
    form: de un salto, de puntillas
    example: entró de puntillas
  - wordType: kick open, talk into
    form: abrir de una patada; convencer hablando
    example: Abrió de una patada.
  - wordType: up the street
    form: calle arriba, río abajo, escaleras arriba
    example: calle arriba
  - wordType: back and forth, around
    form: de un lado a otro, por todas partes, dando vueltas
    example: daba vueltas
  - wordType: make for; go past
    form: dirigirse a, pasar de largo, rodear, bordear
    example: pasó de largo
detection:
  - - pos:
        - verb
    - pos:
        - verb
        - gerund
  - - surface: a
    - surface: nado
  - - surface: calle
    - surface: arriba
  - - surface: río
    - surface: abajo
related:
  - es:grammar:gerund-uses
  - es:grammar:adverb-chains
  - es:grammar:azo-on
---

English puts the **manner** in the verb and the **direction** in a little word: _He ran up the stairs_. Spanish does it the other way round: the **verb** says where, and the manner comes after, if at all.

- He **ran up** the stairs: **Subió** las escaleras **corriendo**.
- She **swam across** the river: **Cruzó** el río **a nado**.
- They **tiptoed out**: **Salieron de puntillas**.
- He **kicked** the door **open**: **Abrió** la puerta **de una patada**.

So look for the English particle first: **in** = entrar, **out** = salir, **up** = subir, **down** = bajar, **across** = cruzar, **back** = volver, **away** = irse, **past** = pasar, **around** = rodear.

If the manner is obvious, leave it out: a bird **salió por la ventana**, not _salió volando_ unless it matters.

**When there is no border crossed**, the manner verb is fine: **Nadó hasta la isla. Corrió hacia el atrio.**

**Noun + arriba, abajo, adentro**: **río abajo**, downriver; **mar adentro**, out to sea.
