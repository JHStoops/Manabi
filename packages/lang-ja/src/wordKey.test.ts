import { japanese } from './index';

test('a word is keyed by its written form and reading (DR-02)', () => {
  expect(japanese.wordKey({ written: '水', reading: 'みず' })).toBe('ja:word:水:みず');
});
