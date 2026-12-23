import { spanish } from '@manabi/lang-es';
import type { AnalyzerToken } from '@manabi/core';
import { loadAnalyzer } from './segmentation';

// #526: the Spanish plugin choosing between the readings of the committed lexicon. These are
// everyday sentences that were once read wrongly.
let analyze: (text: string) => AnalyzerToken[];
beforeAll(async () => {
  analyze = await loadAnalyzer('lexicon-es');
});

test.each([
  ['¿Por qué lloras?', 'por qué llorar'],
  ['Por supuesto.', 'por supuesto'],
  ['Él me ve.', 'él me ver'],
  ['Se fue a casa.', 'se ir a casa'],
  ['Ve a casa.', 'ir a casa'],
  ['Ven conmigo.', 'venir conmigo'],
  ['Sé amable.', 'ser amable'],
  ['Sé la verdad.', 'saber el verdad'],
  ['Di la verdad.', 'decir el verdad'],
  ['Haz ejercicio.', 'hacer ejercicio'],
  ['Nadie vino.', 'nadie venir'],
  ['Vino sin avisar.', 'venir sin avisar'],
  ['Vino tinto.', 'vino tinto'],
  ['Como estaba enfermo, no fui.', 'como estar enfermo no ser'],
  ['Es la una y media.', 'ser el un y medio'],
  ['Me siento en la silla.', 'me sentar en el silla'],
  ['Me siento mal.', 'me sentir mal'],
  ['No para de llover.', 'no parar de llover'],
  ['Es para mi hermano.', 'ser para mi hermano'],
  ['Gana mucho dinero.', 'ganar mucho dinero'],
  ['Uno de mis amigos.', 'uno de mi amigo'],
  ['Vivo aquí desde hace un año.', 'vivir aquí desde hacer un año'],
  ['Es alto e interesante.', 'ser alto y interesante'],
  ['Son las cuatro y media.', 'ser el cuatro y medio'],
  ['¿Cuánto cuesta la bicicleta?', 'cuánto costar el bicicleta'],
  ['La guitarra es demasiado cara.', 'el guitarra ser demasiado caro'],
  ['Nos gustan las películas divertidas.', 'nos gustar el película divertido'],
  ['Los martes estudio inglés.', 'el martes estudiar inglés'],
  ['A veces canto en casa.', 'a vez cantar en casa'],
  ['Hay más comida.', 'haber más comida'],
  ['La comida está en la mesa.', 'el comida estar en el mesa'],
  ['El estudio está cerca.', 'el estudio estar cerca'],
  ['Lucía se lava las manos.', 'Lucía se lavar el mano'],
  ['Marta siempre lleva ropa.', 'Marta siempre llevar ropa'],
  ['Es mi quinta victoria.', 'ser mi quinto victoria'],
  ['¡Qué frío hace!', 'qué frío hacer'],
  ['Nunca la uso.', 'nunca lo usar'],
  ['Siempre la casa está limpia.', 'siempre el casa estar limpio'],
  ['Llegamos cansadísimos.', 'llegar cansado'],
  ['Corta la cebolla y pela las papas.', 'cortar el cebolla y pelar el papa'],
  ['Venga conmigo.', 'venir conmigo'],
  ['Fue construido por los romanos.', 'ser construir por el romano'],
  ['La casa en la que vivía era vieja.', 'el casa en el que vivir ser viejo'],
  ['Estimada señora López.', 'estimado señor López'],
  ['Estaba cansada, así que dormí.', 'estar cansado así que dormir'],
  ['Pasé el día nadando.', 'pasar el día nadar'],
  ['Viven juntos.', 'vivir junto'],
  ['¡Qué concierto tan largo!', 'qué concierto tan largo'],
  ['¡Qué rápido pasa el tiempo!', 'qué rápido pasar el tiempo'],
  ['Es igual que la mía.', 'ser igual que el mío'],
  ['El año próximo pienso vivir aquí.', 'el año próximo pensar vivir aquí'],
  ['Espero que todo salga bien.', 'esperar que todo salir bien'],
  ['Quiero que la niña baile hoy.', 'querer que el niño bailar hoy'],
  ['Cualquiera puede hacerlo.', 'cualquiera poder hacer'],
  ['Fue un día larguísimo.', 'ser un día largo'],
])('%s', (text, bases) => {
  expect(
    spanish
      .segment(analyze(text))
      .map((t) => t.base)
      .join(' '),
  ).toBe(bases);
});
