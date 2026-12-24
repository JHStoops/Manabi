import { useRef, useState } from 'react';
import type { InputHTMLAttributes } from 'react';
import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import { TYPED_ANSWER_MAX_LENGTH } from '@manabi/core';
import type { LanguagePlugin } from '@manabi/core';
import { buttonStyle } from '../../ui';

const Keys = styled.span`
  display: flex;
  /* A whole row under the field; inside a sentence, under the whole sentence. */
  order: 1;
  flex-basis: 100%;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.spacing(1)};
  margin-top: ${({ theme }) => theme.spacing(2)};
`;
const Key = styled.button`
  ${({ theme }) => buttonStyle(theme, 'secondary')};
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  font-size: 1.125rem;
`;

/** Product Spec section 12: a button for each letter the plugin says a keyboard may lack. */
function LetterKeys({
  plugin,
  disabled,
  onKey,
}: {
  plugin: LanguagePlugin;
  disabled?: boolean;
  onKey(letter: string): void;
}) {
  const { t } = useTranslation();
  return (
    <Keys role="group" aria-label={t('exercise.letters')}>
      {plugin.inputKeys?.map((letter) => (
        <Key
          key={letter}
          type="button"
          lang={plugin.code}
          disabled={disabled}
          // Pressing one leaves the focus, and a phone's keyboard, where they are.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onKey(letter)}
        >
          {letter}
        </Key>
      ))}
    </Keys>
  );
}

type KanaInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  plugin: LanguagePlugin;
  /** Called with the field's text after each change. */
  onChange(value: string): void;
};

/**
 * FR-142: a text field that converts romaji to kana as the learner types, using the plugin's
 * `convertInput`. Text from a device IME is left alone while it is being composed. For a plugin
 * without input conversion (FR-241) it is a plain text field, with buttons for the letters the
 * plugin says a keyboard may lack (`inputKeys`).
 */
export function KanaInput({ plugin, onChange, ...rest }: KanaInputProps) {
  const [value, setValue] = useState('');
  const composing = useRef(false);
  const field = useRef<HTMLInputElement>(null);

  const update = (text: string) => {
    setValue(text);
    onChange(text);
  };
  /** Puts a letter where the caret is, in place of what is selected. */
  const insert = (key: string) => {
    const input = field.current!;
    const start = input.selectionStart ?? value.length;
    const end = input.selectionEnd ?? start;
    const text = value.slice(0, start) + key + value.slice(end);
    // Written now, for the reason given in onChange below.
    input.value = text;
    input.focus();
    input.setSelectionRange(start + key.length, start + key.length);
    update(text);
  };
  const input = (
    <input
      ref={field}
      // Phone keyboards would capitalize the first letter, which gives katakana.
      autoCapitalize="off"
      autoCorrect="off"
      spellCheck={false}
      lang={plugin.code}
      maxLength={TYPED_ANSWER_MAX_LENGTH}
      {...rest}
      value={value}
      onCompositionStart={() => (composing.current = true)}
      onCompositionEnd={(event) => {
        composing.current = false;
        // Android keyboards compose whole words, so convert here too (kana pass through unchanged).
        const text = event.currentTarget.value;
        update(plugin.features.inputConversion ? plugin.convertInput(text, 'romaji') : text);
      }}
      onChange={(event) => {
        const text = event.target.value;
        if (
          !plugin.features.inputConversion ||
          composing.current ||
          (event.nativeEvent as InputEvent).isComposing
        )
          return update(text);
        // Write the converted text and caret into the field now, so React's own value sync
        // (which would put the caret at the end) finds nothing to change. A conversion can span
        // the caret, so keep its distance from the end.
        const converted = plugin.convertInput(text, 'romaji');
        const input = event.target;
        const caret = Math.max(0, converted.length - (text.length - (input.selectionStart ?? 0)));
        input.value = converted;
        input.setSelectionRange(caret, caret);
        update(converted);
      }}
    />
  );
  if (!plugin.inputKeys?.length) return input;
  return (
    <>
      {input}
      <LetterKeys plugin={plugin} disabled={rest.disabled} onKey={insert} />
    </>
  );
}
