---
key: es:grammar:comparatives-review
level: A2
pattern: más… que, mejor, mayor
meaning: comparing people
themes:
  - comparison
  - adjectives
formation:
  - wordType: more
    form: más + adjective + que
    example: más generoso que su hermano
  - wordType: less
    form: menos + adjective + que
    example: menos rebelde que antes
  - wordType: better, worse
    form: mejor, peor + que
    example: Cocina mejor que yo.
  - wordType: older, younger
    form: mayor, menor + que
    example: Es mayor que Luis.
  - wordType: much more
    form: mucho + más, menos, mejor
    example: mucho más sociable
detection:
  - - surface: más
    - pos:
        - adjective
    - surface: que
  - - surface: menos
    - pos:
        - adjective
    - surface: que
  - - surface: mejor
    - surface: que
  - - surface: peor
    - surface: que
  - - surface: mayor
    - surface: que
related:
  - es:grammar:comparison-mas-que
  - es:grammar:mejor-peor
  - es:grammar:tan-como
---

You know the parts already. Here they work together to compare people.

- Ana es más sociable que su hermana. Ana is more sociable than her sister.
- Diego es menos rebelde que antes. Diego is less rebellious than before.
- Mi jefa habla mejor que yo. My boss speaks better than I do.
- Mi primo es dos años mayor que yo. My cousin is two years older than me.

After **que**, use **yo** and **tú**, not **mí** and **ti**: **más alto que yo**.

To say "much more", put **mucho** in front: **mucho más generoso, mucho mejor**. It is not **muy más**.

**Mejor** and **peor** already mean "better" and "worse", so they never take **más**. For age, use **mayor** and **menor**: **mi hermana mayor**, "my older sister". They have a plural: **mis hermanos mayores**.

"Than before" is **que antes**, and "than people think" is **de lo que la gente piensa**.
