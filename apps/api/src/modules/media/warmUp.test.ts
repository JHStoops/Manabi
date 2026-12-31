import type { FastifyBaseLogger } from 'fastify';
import type { TtsRequest } from '@manabi/core';
import { languagePlugins } from '../../plugins';
import { warmUpTts } from './warmUp';

// FR-139 (#454).
describe('warmUpTts', () => {
  const voicesOf = (code: string) => languagePlugins.get(code).ttsVoice.voices;
  const voices = languagePlugins.codes().flatMap(voicesOf);
  const log = { info: jest.fn(), warn: jest.fn() };
  const logger = log as unknown as FastifyBaseLogger;
  beforeEach(() => jest.resetAllMocks());

  it('says something once in every voice', async () => {
    const calls: TtsRequest[] = [];
    const synthesize = (req: TtsRequest) => {
      calls.push(req);
      return Promise.resolve(new Uint8Array());
    };
    await warmUpTts({ synthesize }, logger, {});
    expect(calls.map((c) => c.voice)).toEqual(voices);
    // #567: Silero speaks only Cyrillic.
    expect(new Set(calls.map((c) => `${c.provider}:${c.reading}`))).toEqual(
      new Set(['kokoro:1', 'silero:да']),
    );
    expect(log.info).toHaveBeenCalledTimes(1);
  });

  it('skips disabled languages, so their engine never loads (#567)', async () => {
    const calls: TtsRequest[] = [];
    const synthesize = (req: TtsRequest) => {
      calls.push(req);
      return Promise.resolve(new Uint8Array());
    };
    await warmUpTts({ synthesize }, logger, { disabled: ['ru'] });
    expect(calls.map((c) => c.voice)).toEqual(voices.filter((v) => !voicesOf('ru').includes(v)));
    expect(calls.some((c) => c.provider === 'silero')).toBe(false);
  });

  it('waits for an engine that is still starting, without repeating a voice', async () => {
    const synthesize = jest
      .fn()
      .mockRejectedValueOnce(new Error('ECONNREFUSED'))
      .mockResolvedValueOnce(new Uint8Array())
      .mockRejectedValueOnce(new Error('timeout'))
      .mockResolvedValue(new Uint8Array());
    await warmUpTts({ synthesize }, logger, { waitMs: 1 });
    expect(synthesize).toHaveBeenCalledTimes(voices.length + 2);
    expect(log.warn).not.toHaveBeenCalled();
  });

  it('gives up on an engine that stays down with a warning, never an error (NFR-23)', async () => {
    const synthesize = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));
    await warmUpTts({ synthesize }, logger, { tries: 3, waitMs: 1 });
    expect(synthesize).toHaveBeenCalledTimes(3);
    expect(log.warn).toHaveBeenCalledTimes(1);
  });

  it('stops quietly with the app', async () => {
    const stopping = new AbortController();
    const synthesize = jest.fn().mockRejectedValue(new Error('ECONNREFUSED'));
    const done = warmUpTts({ synthesize }, logger, { signal: stopping.signal, waitMs: 60_000 });
    await new Promise((r) => setTimeout(r, 10));
    stopping.abort();
    await done;
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(log.warn).not.toHaveBeenCalled();
  });
});
