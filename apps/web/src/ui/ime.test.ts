import { isImeKeyEvent } from './ime';

describe('isImeKeyEvent (FR-142)', () => {
  it('flags a key event during composition', () => {
    expect(isImeKeyEvent({ isComposing: true, keyCode: 13 })).toBe(true);
  });

  it('flags the WebKit Enter that confirms a conversion after compositionend', () => {
    expect(isImeKeyEvent({ isComposing: false, keyCode: 229 })).toBe(true);
  });

  it('leaves a plain Enter alone', () => {
    expect(isImeKeyEvent({ isComposing: false, keyCode: 13 })).toBe(false);
  });
});
