import { createContext, useContext, useEffect, useReducer, useRef } from 'react';
import type { ReactNode } from 'react';

// FR-135, NFR-23, SDD section 10 (Audio generation): one speak() helper plays the server's clip
// and otherwise speaks with a device voice for the course language.

/** A device voice for the locale: same language subtag ("ja-JP" matches "ja" and "ja_JP"). */
export function findVoice(voices: readonly SpeechSynthesisVoice[], locale: string) {
  const language = locale.split(/[-_]/)[0]!.toLowerCase();
  return voices.find((v) => v.lang.split(/[-_]/)[0]!.toLowerCase() === language);
}

/**
 * What the server has a clip for: an item or sentence (FR-130), or an exercise of the learner's
 * session about a value that is no item, such as a price (#394).
 */
export type ClipOwner =
  | { type: 'item' | 'sentence' | 'entry'; id: number }
  | { type: 'session'; sessionId: number; index: number };

/**
 * FR-131, FR-132: the clip's URL: the uploaded recording, or the generated clip (made on the
 * first request). The browser keeps it and revalidates it on each play (ETag), so a new upload
 * or reading is heard at once.
 */
export function clipUrl(owner: ClipOwner): string {
  if (owner.type === 'session') {
    return `/api/v1/lesson-sessions/${owner.sessionId}/audio/${owner.index}`;
  }
  return `/api/v1/media/audio/${owner.type}/${owner.id}`;
}

/**
 * What to say: the reading (kana for Japanese) and, when the server can provide one, a function
 * returning the clip URL. Playback falls back to the device voice when the clip cannot be
 * played (none can be generated, or the request fails).
 */
export interface Utterance {
  reading: string;
  clip?: () => Promise<string>;
  /** Playback speed; 0.5 for the slow button. */
  rate?: number;
}

export interface Speech {
  /** FR-135: whether the device has a voice for the course language. */
  canSpeak: boolean;
  speak(utterance: Utterance): Promise<void>;
}

export const SpeechContext = createContext<Speech | null>(null);

// Voices load asynchronously in most browsers, so keep them as reducer state fed by the event.
function voicesReducer(_: SpeechSynthesisVoice[], voices: SpeechSynthesisVoice[]) {
  return voices;
}

/** Provides speak() and the capability flag for a course language's `ttsVoice.locale`. */
export function SpeechProvider({ locale, children }: { locale: string; children: ReactNode }) {
  const synth: SpeechSynthesis | undefined = globalThis.speechSynthesis;
  const [voices, setVoices] = useReducer(voicesReducer, synth?.getVoices() ?? []);

  useEffect(() => {
    if (!synth) return;
    const update = () => setVoices(synth.getVoices());
    update();
    synth.addEventListener('voiceschanged', update);
    return () => synth.removeEventListener('voiceschanged', update);
  }, [synth]);

  const voice = findVoice(voices, locale);
  /** The clip last started: a new one stops it, so two never play over each other. */
  const playing = useRef<HTMLAudioElement | null>(null);

  const speech: Speech = {
    canSpeak: voice !== undefined,
    async speak({ reading, clip, rate = 1 }) {
      playing.current?.pause();
      playing.current = null;
      if (clip) {
        let audio: HTMLAudioElement | null = null;
        try {
          audio = new Audio(await clip());
          playing.current = audio;
          // FR-133 (#455): loading a clip resets playbackRate to defaultPlaybackRate (HTML, media
          // load algorithm), and when that happens differs per browser: set both, and once more
          // when it plays.
          audio.defaultPlaybackRate = rate;
          audio.playbackRate = rate;
          await audio.play();
          if (audio.playbackRate !== rate) audio.playbackRate = rate;
          return;
        } catch {
          // Stopped by a later speak() while it was loading: that one is what the learner wants.
          if (audio && playing.current !== audio) return;
          // NFR-23: no clip (engine stopped or failing, none stored): use the device voice.
        }
      }
      if (!voice || !synth) return;
      const utterance = new SpeechSynthesisUtterance(reading);
      utterance.voice = voice;
      utterance.lang = voice.lang;
      utterance.rate = rate;
      synth.cancel();
      synth.speak(utterance);
    },
  };
  return <SpeechContext.Provider value={speech}>{children}</SpeechContext.Provider>;
}

export function useSpeech(): Speech {
  const speech = useContext(SpeechContext);
  if (!speech) throw new Error('useSpeech must be used inside SpeechProvider');
  return speech;
}
