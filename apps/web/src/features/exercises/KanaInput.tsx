import { useRef, useState } from 'react';
import type { InputHTMLAttributes } from 'react';
import type { LanguagePlugin } from '@manabi/core';

type KanaInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  plugin: LanguagePlugin;
  /** Called with the field's text after each change. */
  onChange(value: string): void;
};

/**
 * FR-142: a text field that converts romaji to kana as the learner types, using the plugin's
 * `convertInput`. Text from a device IME is left alone while it is being composed. For a plugin
 * without input conversion (FR-241) it is a plain text field.
 */
export function KanaInput({ plugin, onChange, ...rest }: KanaInputProps) {
  const [value, setValue] = useState('');
  const composing = useRef(false);

  const update = (text: string) => {
    setValue(text);
    onChange(text);
  };
  return (
    <input
      // Phone keyboards would capitalize the first letter, which gives katakana.
      autoCapitalize="off"
      autoCorrect="off"
      spellCheck={false}
      lang={plugin.code}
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
}
