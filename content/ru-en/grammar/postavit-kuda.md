---
key: ru:grammar:postavit-kuda
level: A2
pattern: поста́вить на стол, под стол
meaning: 'put: where to'
themes:
  - prepositions
  - cases
  - verbs
formation:
  - wordType: put standing
    form: поста́вить + куда́?
    example: поста́вить ла́мпу на стол
  - wordType: under, behind
    form: под, за + accusative
    example: поста́вить под стол
  - wordType: be there
    form: под, за + instrumental
    example: Он стои́т под столо́м.
  - wordType: throw
    form: бро́сить, ки́нуть, вы́бросить + куда́?
    example: вы́бросить в му́сор
detection:
  - - base: поставить
      pos:
        - verb
  - - base: под
    - pos:
        - accusative
  - - base: за
    - pos:
        - accusative
---

Putting asks **куда́?**, so the place goes into the **accusative**. Being there asks **где?**.

- **Поста́вь** ла́мпу **на стол**. Ла́мпа стои́т **на столе́**.
- **Положи́** су́мку **под стул**. Су́мка лежи́т **под сту́лом**.
- **Поста́вь** я́щик **за дверь**. Я́щик стои́т **за две́рью**.
- **Пове́сь** ка́рту **над столо́м**: **над, пе́ред** and **ме́жду** keep the instrumental even so.

**Поста́вить** is for things that stand, **положи́ть** for things that lie, **пове́сить** for things that hang.

**Поста́вить**: **я поста́влю, ты поста́вишь**; **Поста́вь! Поста́вьте!**

To throw away: **вы́бросить** or, more casually, **вы́кинуть**: **Вы́броси э́ту па́чку в му́сор!**
