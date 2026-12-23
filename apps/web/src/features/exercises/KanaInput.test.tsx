import { ThemeProvider } from '@emotion/react';
import { fireEvent, render, screen } from '@testing-library/react';
import { spanish } from '@manabi/lang-es';
import { japanese } from '@manabi/lang-ja';
import type { LanguagePlugin } from '@manabi/core';
import { sakuraLight } from '../../theme';
import '../../i18n';
import { KanaInput } from './KanaInput';

const type = (input: HTMLElement, value: string) => fireEvent.change(input, { target: { value } });

describe('KanaInput (FR-142)', () => {
  it('converts romaji live, with capitals giving katakana', () => {
    const onChange = jest.fn();
    render(<KanaInput plugin={japanese} aria-label="answer" onChange={onChange} />);
    const input = screen.getByLabelText('answer') as HTMLInputElement;
    type(input, 'ka');
    expect(input.value).toBe('か');
    type(input, 'かn');
    expect(input.value).toBe('かn');
    type(input, 'かna');
    expect(input.value).toBe('かな');
    type(input, 'KYOU');
    expect(input.value).toBe('キョウ');
    expect(onChange).toHaveBeenLastCalledWith('キョウ');
  });

  it.each([
    ['KA', 'カ'],
    ['KITTE', 'キッテ'],
    ['KYOU', 'キョウ'],
    ['konnichiha', 'こんにちは'],
    ['konnnichiha', 'こんにちは'],
    ['kanna', 'かんな'],
    ['sennen ', 'せんねん '],
    ['onna', 'おんな'],
  ])('converts %s to %s typed one key at a time', (keys, expected) => {
    render(<KanaInput plugin={japanese} aria-label="answer" onChange={jest.fn()} />);
    const input = screen.getByLabelText('answer') as HTMLInputElement;
    for (const key of keys) type(input, input.value + key);
    expect(input.value).toBe(expected);
  });

  it('turns off phone keyboard capitalization and correction', () => {
    render(<KanaInput plugin={japanese} aria-label="answer" onChange={jest.fn()} />);
    const input = screen.getByLabelText('answer');
    expect(input.getAttribute('autocapitalize')).toBe('off');
    expect(input.getAttribute('lang')).toBe('ja');
    expect(input.getAttribute('spellcheck')).toBe('false');
  });

  it('converts romaji composed by a keyboard that composes whole words', () => {
    render(<KanaInput plugin={japanese} aria-label="answer" onChange={jest.fn()} />);
    const input = screen.getByLabelText('answer') as HTMLInputElement;
    fireEvent.compositionStart(input);
    type(input, 'kanna');
    expect(input.value).toBe('kanna');
    fireEvent.compositionEnd(input);
    expect(input.value).toBe('かんな');
  });

  it('passes IME composition through unchanged, then converts later romaji', () => {
    const onChange = jest.fn();
    render(<KanaInput plugin={japanese} aria-label="answer" onChange={onChange} />);
    const input = screen.getByLabelText('answer') as HTMLInputElement;
    fireEvent.compositionStart(input);
    type(input, 'ka');
    expect(input.value).toBe('ka');
    type(input, 'か');
    expect(input.value).toBe('か');
    fireEvent.compositionEnd(input);
    expect(input.value).toBe('か');
    expect(onChange).toHaveBeenLastCalledWith('か');
    type(input, 'かka');
    expect(input.value).toBe('かか');
  });

  it('is a plain text field for a plugin without input conversion', () => {
    const plugin = {
      ...japanese,
      code: 'es',
      features: { ...japanese.features, inputConversion: false },
    };
    const onChange = jest.fn();
    render(<KanaInput plugin={plugin as LanguagePlugin} aria-label="answer" onChange={onChange} />);
    const input = screen.getByLabelText('answer') as HTMLInputElement;
    // #364: the field's language is the plugin's, not a hardcoded Japanese.
    expect(input.lang).toBe('es');
    type(input, 'ka');
    expect(input.value).toBe('ka');
    expect(onChange).toHaveBeenLastCalledWith('ka');
  });

  it('offers the letters a keyboard may lack, put where the caret is', () => {
    const onChange = jest.fn();
    render(
      <ThemeProvider theme={sakuraLight}>
        <KanaInput plugin={spanish} aria-label="answer" onChange={onChange} />
      </ThemeProvider>,
    );
    const input = screen.getByLabelText('answer') as HTMLInputElement;
    type(input, 'manana');
    input.setSelectionRange(2, 3);
    fireEvent.click(screen.getByRole('button', { name: 'ñ' }));
    expect(input.value).toBe('mañana');
    expect(input.selectionStart).toBe(3);
    expect(document.activeElement).toBe(input);
    expect(onChange).toHaveBeenLastCalledWith('mañana');
  });

  describe('caret', () => {
    // Types `text` as the browser would: the value changes and the caret sits at `caret`.
    const typeAt = (input: HTMLInputElement, text: string, caret: number) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
      input.setSelectionRange(caret, caret);
      fireEvent.change(input);
    };

    it('stays after the converted text when editing mid-text', () => {
      render(<KanaInput plugin={japanese} aria-label="answer" onChange={jest.fn()} />);
      const input = screen.getByLabelText('answer') as HTMLInputElement;
      type(input, 'かnさ');
      typeAt(input, 'かnaさ', 3);
      expect(input.value).toBe('かなさ');
      expect([input.selectionStart, input.selectionEnd]).toEqual([2, 2]);
    });

    it('follows a conversion that shortens the text before the caret', () => {
      render(<KanaInput plugin={japanese} aria-label="answer" onChange={jest.fn()} />);
      const input = screen.getByLabelText('answer') as HTMLInputElement;
      type(input, 'かnさ');
      typeAt(input, 'かnnさ', 3);
      expect(input.value).toBe('かんさ');
      expect(input.selectionStart).toBe(2);
    });

    it('leaves the caret alone while composing', () => {
      render(<KanaInput plugin={japanese} aria-label="answer" onChange={jest.fn()} />);
      const input = screen.getByLabelText('answer') as HTMLInputElement;
      type(input, 'かさ');
      fireEvent.compositionStart(input);
      typeAt(input, 'かkさ', 2);
      expect(input.value).toBe('かkさ');
      expect(input.selectionStart).toBe(2);
    });
  });
});
