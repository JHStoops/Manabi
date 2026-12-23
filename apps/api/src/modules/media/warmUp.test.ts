import type { FastifyBaseLogger } from 'fastify';
import type { TtsRequest } from '@manabi/core';
import { languagePlugins } from '../../plugins';
import { warmUpTts } from './warmUp';

// FR-139 (#454).
describe('warmUpTts', () => {
  const voices = languagePlugins
    .codes()
    .map((code) => languagePlugins.get(code).ttsVoice.voice)
    .filter((voice) => voice !== null);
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
    expect(log.info).toHaveBeenCalledTimes(1);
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
