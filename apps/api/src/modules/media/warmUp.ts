import type { FastifyBaseLogger } from 'fastify';
import type { TtsProvider } from '@manabi/core';
import { languagePlugins } from '../../plugins';

/** Said the same way by the engine whatever the language, so no plugin has to supply a text. */
const SAMPLE = '1';

/**
 * FR-139 (#454): one throwaway synthesis per language's voice, so the engine has loaded each
 * voice and language before a learner waits for them. The tts container starts more slowly than
 * the API (13 s measured), so failures are retried for a while; then it gives up with a warning,
 * as study works without the engine (NFR-23). Never rejects. `signal` stops it with the app.
 */
export async function warmUpTts(
  tts: TtsProvider,
  log: FastifyBaseLogger,
  { signal, tries = 24, waitMs = 5000 }: { signal?: AbortSignal; tries?: number; waitMs?: number },
): Promise<void> {
  const started = Date.now();
  const left = languagePlugins.codes().flatMap((code) => {
    const { voice, providerLanguage } = languagePlugins.get(code).ttsVoice;
    return voice === null ? [] : [{ voice, providerLanguage }];
  });
  let error: unknown;
  for (let i = 0; i < tries && !signal?.aborted; i++) {
    try {
      while (left[0]) {
        const { voice, providerLanguage } = left[0];
        await tts.synthesize({ text: SAMPLE, reading: SAMPLE, voice, language: providerLanguage });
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
