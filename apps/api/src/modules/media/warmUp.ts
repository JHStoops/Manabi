import type { FastifyBaseLogger } from 'fastify';
import type { TtsProvider } from '@manabi/core';
import { languagePlugins } from '../../plugins';

/**
 * Said the same way by each engine whatever the language, so no plugin has to supply a text.
 * Silero reads only Cyrillic letters, so it says "да" (#567).
 */
const SAMPLE = { kokoro: '1', silero: 'да' } as const;

/**
 * FR-139 (#454): one throwaway synthesis per language's voice, so the engine has loaded each
 * voice and language before a learner waits for them. The tts container starts more slowly than
 * the API (13 s measured), so failures are retried for a while; then it gives up with a warning,
 * as study works without the engine (NFR-23). Never rejects. `signal` stops it with the app.
 * #567: `disabled` languages are skipped, so their engine never loads its model.
 */
export async function warmUpTts(
  tts: TtsProvider,
  log: FastifyBaseLogger,
  {
    signal,
    tries = 24,
    waitMs = 5000,
    disabled = [],
  }: { signal?: AbortSignal; tries?: number; waitMs?: number; disabled?: readonly string[] },
): Promise<void> {
  const started = Date.now();
  const left = languagePlugins
    .codes()
    .filter((code) => !disabled.includes(code))
    .flatMap((code) => {
      const { provider, voices, providerLanguage } = languagePlugins.get(code).ttsVoice;
      return voices.map((voice) => ({ provider, voice, providerLanguage }));
    });
  let error: unknown;
  for (let i = 0; i < tries && !signal?.aborted; i++) {
    try {
      while (left[0]) {
        const { provider, voice, providerLanguage } = left[0];
        await tts.synthesize({
          text: SAMPLE[provider],
          reading: SAMPLE[provider],
          provider,
          voice,
          language: providerLanguage,
        });
        left.shift();
      }
      log.info({ ms: Date.now() - started }, 'Speech engine warmed up');
      return;
    } catch (err) {
      error = err;
    }
    if (i < tries - 1) await wait(waitMs, signal);
  }
  if (!signal?.aborted) log.warn({ err: error }, 'Speech engine not warmed up');
}

/** Resolves after `ms`, or as soon as `signal` aborts; never keeps the process alive. */
function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const timer = setTimeout(resolve, ms);
    timer.unref();
    signal?.addEventListener('abort', () => (clearTimeout(timer), resolve()), { once: true });
  });
}
