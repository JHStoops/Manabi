import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '../../i18n';
import { AppThemeProvider } from '../../theme';
import { audioOwner } from '../exercises/Heard';
import { SpeakerButton, SpeakerButtons } from './SpeakerButton';
import { SpeechProvider, findVoice } from './speech';
import type { ClipOwner } from './speech';

const jaVoice = { lang: 'ja-JP', name: 'Kyoko' } as SpeechSynthesisVoice;
const enVoice = { lang: 'en-US', name: 'Alex' } as SpeechSynthesisVoice;

let synth: { getVoices: jest.Mock; speak: jest.Mock; cancel: jest.Mock } & Partial<EventTarget>;
let play: jest.Mock;
/** Every Audio element created, with its source and playback rate. */
let audios: { src: string; playbackRate: number }[];

beforeEach(() => {
  synth = {
    getVoices: jest.fn(() => [enVoice, jaVoice]),
    speak: jest.fn(),
    cancel: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  };
  play = jest.fn().mockResolvedValue(undefined);
  audios = [];
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
  Object.assign(globalThis, {
    speechSynthesis: synth,
    SpeechSynthesisUtterance: function (this: { text: string }, text: string) {
      this.text = text;
    },
    Audio: function (this: { src: string; play: jest.Mock; playbackRate: number }, src: string) {
      this.src = src;
      this.play = play;
      this.playbackRate = 1;
      audios.push(this);
    },
  });
});

function renderButton(clip?: () => Promise<string>) {
  render(
    <AppThemeProvider>
      <SpeechProvider locale="ja-JP">
        <SpeakerButton what="word" reading="たべる" clip={clip} />
      </SpeechProvider>
    </AppThemeProvider>,
  );
}

describe('SpeakerButton', () => {
  it('plays the server clip when one is returned', async () => {
    renderButton(() => Promise.resolve('/media/clip.opus'));
    fireEvent.click(screen.getByRole('button', { name: 'Play word' }));
    await waitFor(() => expect(play).toHaveBeenCalled());
    expect(synth.speak).not.toHaveBeenCalled();
  });

  it('falls back to the device voice, speaking the reading, when the clip request fails', async () => {
    renderButton(() => Promise.reject(new Error('503')));
    fireEvent.click(screen.getByRole('button', { name: 'Play word' }));
    await waitFor(() => expect(synth.speak).toHaveBeenCalled());
    const spoken = synth.speak.mock.calls[0]![0];
    expect(spoken).toMatchObject({ text: 'たべる', voice: jaVoice, lang: 'ja-JP' });
  });

  it('uses the device voice when there is no clip source (before #65)', async () => {
    renderButton();
    fireEvent.click(screen.getByRole('button', { name: 'Play word' }));
    await waitFor(() => expect(synth.speak).toHaveBeenCalled());
  });

  it('is busy until the sound starts, and ignores presses meanwhile (FR-139, #454)', async () => {
    let started!: () => void;
    play.mockReturnValue(new Promise<void>((resolve) => (started = resolve)));
    renderButton(() => Promise.resolve('/media/clip.opus'));
    const button = screen.getByRole('button', { name: 'Play word' });
    expect(button.getAttribute('aria-busy')).toBe('false');
    fireEvent.click(button);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    await waitFor(() => expect(play).toHaveBeenCalled());
    fireEvent.click(button);
    started();
    await waitFor(() => expect(button.getAttribute('aria-busy')).toBe('false'));
    expect(audios).toHaveLength(1);
  });

  it('is no longer busy once the device voice takes over from a failed clip', async () => {
    renderButton(() => Promise.reject(new Error('503')));
    const button = screen.getByRole('button', { name: 'Play word' });
    fireEvent.click(button);
    await waitFor(() => expect(synth.speak).toHaveBeenCalled());
    await waitFor(() => expect(button.getAttribute('aria-busy')).toBe('false'));
  });

  it('hides the button when the device has no voice for the language', () => {
    synth.getVoices.mockReturnValue([enVoice]);
    renderButton();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('hides the button when speechSynthesis does not exist', () => {
    Object.assign(globalThis, { speechSynthesis: undefined });
    renderButton();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('SpeakerButtons (FR-130, FR-133)', () => {
  function renderPair(owner?: ClipOwner) {
    render(
      <AppThemeProvider>
        <SpeechProvider locale="ja-JP">
          <SpeakerButtons what="example" reading="みずです" owner={owner} />
        </SpeechProvider>
      </AppThemeProvider>,
    );
  }

  it('shows a normal and a slow button', () => {
    renderPair({ type: 'sentence', id: 7 });
    expect(screen.getAllByRole('button').map((b) => b.getAttribute('aria-label'))).toEqual([
      'Play example',
      'Play example slowly',
    ]);
  });

  it("plays the owner's server clip at normal speed", async () => {
    renderPair({ type: 'item', id: 3 });
    fireEvent.click(screen.getByRole('button', { name: 'Play example' }));
    await waitFor(() => expect(play).toHaveBeenCalled());
    expect(audios).toEqual([
      expect.objectContaining({ src: '/api/v1/media/audio/item/3', playbackRate: 1 }),
    ]);
    expect(synth.speak).not.toHaveBeenCalled();
  });

  it("plays the session's clip of a value that is no item (#394)", async () => {
    const audio = { text: '¥4', reading: 'よえん', sessionClip: { sessionId: 8, index: 2 } };
    renderPair(audioOwner(audio)!);
    fireEvent.click(screen.getByRole('button', { name: 'Play example' }));
    await waitFor(() => expect(play).toHaveBeenCalled());
    expect(audios).toEqual([
      expect.objectContaining({ src: '/api/v1/lesson-sessions/8/audio/2', playbackRate: 1 }),
    ]);
  });

  it('plays the server clip at 0.5 speed from the slow button', async () => {
    renderPair({ type: 'sentence', id: 7 });
    fireEvent.click(screen.getByRole('button', { name: 'Play example slowly' }));
    await waitFor(() => expect(play).toHaveBeenCalled());
    expect(audios).toEqual([
      expect.objectContaining({ src: '/api/v1/media/audio/sentence/7', playbackRate: 0.5 }),
    ]);
  });

  it('keeps the slow speed when the browser resets it while loading the clip (#455)', async () => {
    // HTML media load algorithm: playbackRate is set to defaultPlaybackRate when loading starts.
    play.mockImplementation(function (this: HTMLAudioElement) {
      this.playbackRate = this.defaultPlaybackRate ?? 1;
      return Promise.resolve();
    });
    renderPair({ type: 'sentence', id: 7 });
    fireEvent.click(screen.getByRole('button', { name: 'Play example slowly' }));
    await waitFor(() => expect(play).toHaveBeenCalled());
    expect(audios).toEqual([expect.objectContaining({ playbackRate: 0.5 })]);
  });

  it('sets the slow speed again when the browser forces normal speed on play (#455)', async () => {
    play.mockImplementation(function (this: HTMLAudioElement) {
      this.playbackRate = 1;
      return Promise.resolve();
    });
    renderPair({ type: 'sentence', id: 7 });
    fireEvent.click(screen.getByRole('button', { name: 'Play example slowly' }));
    await waitFor(() => expect(audios).toEqual([expect.objectContaining({ playbackRate: 0.5 })]));
  });

  it('falls back to the device voice at the same speed when the clip cannot play (NFR-23)', async () => {
    play.mockRejectedValue(new Error('NotSupportedError'));
    renderPair({ type: 'sentence', id: 7 });
    fireEvent.click(screen.getByRole('button', { name: 'Play example slowly' }));
    await waitFor(() => expect(synth.speak).toHaveBeenCalled());
    expect(synth.speak.mock.calls[0]![0]).toMatchObject({ text: 'みずです', rate: 0.5 });
  });

  it('uses the device voice without an owner', async () => {
    renderPair();
    fireEvent.click(screen.getByRole('button', { name: 'Play example' }));
    await waitFor(() => expect(synth.speak).toHaveBeenCalled());
    expect(audios).toEqual([]);
  });

  it('still plays the server clip when the device has no voice (FR-135)', async () => {
    synth.getVoices.mockReturnValue([enVoice]);
    renderPair({ type: 'item', id: 3 });
    fireEvent.click(screen.getByRole('button', { name: 'Play example slowly' }));
    await waitFor(() => expect(play).toHaveBeenCalled());
    expect(audios).toEqual([
      expect.objectContaining({ src: '/api/v1/media/audio/item/3', playbackRate: 0.5 }),
    ]);
  });

  it('renders nothing without a clip when the device has no voice', () => {
    synth.getVoices.mockReturnValue([enVoice]);
    renderPair();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('findVoice', () => {
  it('matches on the language subtag', () => {
    expect(findVoice([enVoice, { lang: 'ja_JP' } as SpeechSynthesisVoice], 'ja-JP')?.lang).toBe(
      'ja_JP',
    );
    expect(findVoice([enVoice], 'ja-JP')).toBeUndefined();
  });
});
