const ACUTE: Record<string, string> = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' };

/** Capitals stay capitals, so that names and sentence starts read as before. */
const sameCase = (from: string, to: string) =>
  from === from.toLowerCase() ? to : to[0]!.toUpperCase() + to.slice(1);

/**
 * #527: the speech engine knows only the Spanish of Spain (cinco with a th sound, calle with an ly
 * sound). This spells a text the way it sounds in Latin America, which that engine then reads
 * right: sinco, caye. The learner never sees it. Feliz becomes felís: with an s at the end, the
 * stress would move to the first syllable. Conllevar keeps its ll: the engine reads ny as ñ.
 */
export function latinAmericanSpelling(text: string): string {
  return text.replace(/\p{L}+/gu, (word) => {
    const stressed = /[áéíóú]/i.test(word)
      ? word
      : word.replace(/([aeiou])(z)$/i, (_, v: string, z: string) => {
          return sameCase(v, ACUTE[v.toLowerCase()]!) + z;
        });
    return stressed
      .replace(/([sx])c(?=[eiéí])/gi, '$1')
      .replace(/c(?=[eiéí])/gi, (c) => sameCase(c, 's'))
      .replace(/(?<!z)z(?!z)/gi, (z) => sameCase(z, 's'))
      .replace(/(?<!n)ll(?=[aeiouáéíóú])/gi, (ll) => sameCase(ll, 'y'));
  });
}
