/**
 * FR-142: whether a key event belongs to an IME composition, so Enter must not act on the field.
 * Most browsers flag it with `isComposing`. WebKit (Safari, iOS) fires `compositionend` before
 * the keydown of the Enter that confirms a conversion, so that keydown has `isComposing` false and
 * only `keyCode` 229 (the "IME is processing" code) gives it away.
 */
export function isImeKeyEvent(event: { isComposing: boolean; keyCode: number }): boolean {
  return event.isComposing || event.keyCode === 229;
}
