import { render } from '@testing-library/react';
import { MixedText } from './MixedText';

const html = (text: string, lang?: string) =>
  render(<MixedText text={text} lang={lang} />).container.innerHTML;

describe('MixedText (WCAG 3.1.2)', () => {
  it.each([
    ['Kanji 父 母', 'Kanji <span lang="ja">父 母</span>'],
    ['How do you read “水” here?', 'How do you read “<span lang="ja">水</span>” here?'],
    ['は and が', '<span lang="ja">は</span> and <span lang="ja">が</span>'],
    ['コーヒー', '<span lang="ja">コーヒー</span>'],
    ['Café 5', 'Café 5'],
    ['', ''],
  ])('marks the words of another script in %p', (text, expected) => {
    expect(html(text, 'ja')).toBe(expected);
  });

  it('leaves text alone for a language in Latin script, and with no course', () => {
    expect(html('Kanji 父', 'es')).toBe('Kanji 父');
    expect(html('Kanji 父')).toBe('Kanji 父');
  });
});
