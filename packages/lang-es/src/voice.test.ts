import { latinAmericanSpelling } from './voice';

// Checked against espeak-ng 1.51, which the speech engine uses: over the 7,461 words of the level
// lists, its Spanish (es) reads these spellings as its Latin American Spanish (es-419) reads the
// words themselves.
test.each([
  ['cinco zapatos', 'sinco sapatos'],
  ['Cecilia vive en esta calle.', 'Sesilia vive en esta caye.'],
  ['¿Dónde está la llave?', '¿Dónde está la yave?'],
  ['Zaragoza', 'Saragosa'],
  // One s sound, not two.
  ['una piscina excelente', 'una pisina exelente'],
  // The stress stays where it was.
  ['feliz, arroz, luz y lápiz', 'felís, arrós, lús y lápis'],
  ['BUEN VIAJE, FELIZ AÑO', 'BUEN VIAJE, FELÍS AÑO'],
  // Read right as they are.
  ['pizza', 'pizza'],
  ['conllevar', 'conllevar'],
  ['casa, chico, queso', 'casa, chico, queso'],
])('#527: %s is sent as %s', (text, sent) => {
  expect(latinAmericanSpelling(text)).toBe(sent);
});
