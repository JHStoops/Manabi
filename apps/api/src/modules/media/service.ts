import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { FastifyBaseLogger } from 'fastify';
import { kanjiVgToHanziWriter } from '@manabi/importers';
import type { Pool } from 'pg';
import type {
  AuthoringAudioStatus,
  LanguagePlugin,
  ListeningAudio,
  StrokeData,
  TtsProvider,
  TtsRequest,
} from '@manabi/core';
import type { Queryable } from '../../db/db';
import { withTransaction } from '../../db/db';
import { AppError } from '../../errors';
import { languagePlugins } from '../../plugins';
import type { AttemptLimiter } from '../../rateLimit';
import type { AudioOwnerType } from '../content/rows';
import {
  AudioFileError,
  encodeOpus,
  removeClip,
  transcodeUpload,
  uploadedClipPath,
  writeClip,
} from './audioFiles';
import {
  deleteUploadedAudio,
  findAudioOwner,
  findStrokeData,
  findUploadedAudio,
  listAudioAssets,
  lockAudioOwner,
  upsertGeneratedAudio,
  upsertUploadedAudio,
} from './queries';
import type { AudioOwnerRow } from './rows';

/** NFR-23: the client falls back to the device voice on this code. */
const noSpeech = () => new AppError('service_unavailable', 'Speech engine unavailable');

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

/**
 * FR-136: what the engine is sent for an owner (the kana reading for Japanese; a sentence's comes
 * from its tiles), and the voice. DR (0001): text_hash is the hash of `reading`.
 */
function spoken(owner: AudioOwnerRow) {
  const plugin = languagePlugins.get(owner.plugin);
  const { provider, voices, providerLanguage, input, respell } = plugin.ttsVoice;
  const text =
    input === 'written'
      ? owner.text
      : owner.reading !== undefined
        ? owner.reading
        : owner.tiles
          ? plugin.readingOf(owner.tiles)
          : ((owner.item && plugin.itemReading(owner.item)) ?? '');
  const reading = respell ? respell(text) : text;
  return { provider, voices, providerLanguage, reading, textHash: sha256(reading) };
}

// FR-131: one generation per clip file at a time; concurrent requests wait for it. The API is a
// single process (SDD section 2), so an in-memory map is enough.
const generating = new Map<string, Promise<void>>();

interface ClipRequest {
  db: Queryable;
  tts: TtsProvider;
  mediaDir: string;
  log: FastifyBaseLogger;
  ownerType: AudioOwnerType;
  ownerId: number;
  /** FR-272: a new clip counts against this limiter, keyed by the account. */
  limiter: AttemptLimiter;
  userId: number;
  /** #384: admins may play clips of draft courses and archived owners. */
  drafts: boolean;
}

/** A clip on the media volume, and its entity tag for conditional requests. */
export interface ClipFile {
  path: string;
  /**
   * #66: changes whenever the clip that plays changes: a new upload (a new path) or a new reading
   * (a new text_hash), so a browser that revalidates never keeps playing an old clip.
   */
  etag: string;
}

const clipFile = (path: string, textHash: string): ClipFile => ({
  path,
  etag: `"${sha256(`${path}\n${textHash}`).slice(0, 32)}"`,
});

/**
 * FR-131, FR-132, FR-136: the Opus clip of an item or sentence. An uploaded clip whose text_hash
 * matches the current reading wins; then a current generated one. Otherwise a clip is generated
 * from the reading, stored on the media volume and recorded. Uploaded clips are never overwritten.
 */
export async function resolveClip(req: ClipRequest): Promise<ClipFile> {
  const { db, ownerType, ownerId } = req;
  const owner = await findAudioOwner(db, ownerType, ownerId, req.drafts);
  if (!owner) throw new AppError('not_found', `No such ${ownerType}`);
  const { provider, voices, providerLanguage, reading, textHash } = spoken(owner);
  if (reading === '') throw new AppError('not_found', `This ${ownerType} has no reading to speak`);

  const assets = await listAudioAssets(db, ownerType, ownerId);
  const current =
    assets.find((a) => a.origin === 'uploaded' && a.text_hash === textHash) ??
    assets.find(
      (a) => a.origin === 'generated' && voices.includes(a.voice ?? '') && a.text_hash === textHash,
    );
  if (current) return clipFile(current.path, textHash);
  // FR-269: a new clip gets one of the language's voices at random, and keeps it.
  const voice = voices[Math.floor(Math.random() * voices.length)];
  if (voice === undefined) throw noSpeech();

  countNewClip(req);
  const path = `audio/${ownerType}/${ownerId}-${voice}.opus`;
  await generateOnce(
    req,
    path,
    { text: owner.text, reading, provider, voice, language: providerLanguage },
    () => upsertGeneratedAudio(db, { ownerType, ownerId, voice, path, textHash }),
  );
  return clipFile(path, textHash);
}

/** FR-272: stored clips are never limited; only a request that reaches generation counts. */
function countNewClip({ limiter, userId }: Pick<ClipRequest, 'limiter' | 'userId'>): void {
  const allowed = limiter.attempt([`user:${userId}`]);
  if (!allowed.allowed) {
    throw new AppError('rate_limited', 'Too many new audio clips; try again later', {
      retryAfterSeconds: allowed.retryAfterSeconds,
    });
  }
}

/** FR-131: speaks `request` into the clip file at `path`, unless that is already under way. */
async function generateOnce(
  { tts, mediaDir, log }: Pick<ClipRequest, 'tts' | 'mediaDir' | 'log'>,
  path: string,
  request: TtsRequest,
  record?: () => Promise<void>,
): Promise<void> {
  let pending = generating.get(path);
  if (!pending) {
    pending = (async () => {
      const opus = await encodeOpus(await tts.synthesize(request));
      // Written whole then renamed, so a concurrent read of the stale clip never sees half a file.
      await writeClip(mediaDir, path, opus);
      await record?.();
    })().finally(() => generating.delete(path));
    generating.set(path, pending);
  }
  try {
    await pending;
  } catch (err) {
    log.warn({ err, path }, 'Audio generation failed');
    throw noSpeech();
  }
}

/**
 * FR-247 (#394): the Opus clip of a value a language plugin made up (a price, a time), which is no
 * item or sentence. The file is named by what it says, so it needs no audio_assets row, is never
 * stale and is shared by every session that asks the same value. The caller checks the learner may
 * have it: only values the server made are spoken, never text a client sends.
 */
// shortcut: nothing removes these files (a few KB each, generated again when missing); delete
// audio/spoken/ if it ever grows too large.
export async function spokenClip(
  req: Pick<ClipRequest, 'tts' | 'mediaDir' | 'log' | 'limiter' | 'userId'>,
  plugin: Pick<LanguagePlugin, 'ttsVoice'>,
  audio: Pick<ListeningAudio, 'text' | 'reading'>,
): Promise<Buffer> {
  const { provider, voices, providerLanguage: language, input, respell } = plugin.ttsVoice;
  const text = input === 'written' ? audio.text : audio.reading;
  const reading = respell ? respell(text) : text;
  const hash = sha256(reading);
  // #567: the file is found by name, so its voice is picked from the hash: random but fixed.
  const voice = voices[parseInt(hash.slice(0, 8), 16) % voices.length];
  if (voice === undefined) throw noSpeech();
  const path = `audio/spoken/${voice}-${hash}.opus`;
  try {
    return await readClip(req.mediaDir, path);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
  }
  countNewClip(req);
  await generateOnce(req, path, { text: audio.text, reading, provider, voice, language });
  return readClip(req.mediaDir, path);
}

/** The bytes of the clip resolveClip finds or generates. */
export async function audioClip(req: ClipRequest): Promise<Buffer> {
  return readFile(join(req.mediaDir, (await resolveClip(req)).path));
}

/** FR-071, FR-077: a character's stroke data for the stroke canvas; 404 when it has none. */
export async function getStrokes(db: Queryable, itemKey: string): Promise<StrokeData> {
  const strokes = (await findStrokeData(db, itemKey)) ?? pluginStrokes(itemKey);
  if (!strokes) throw new AppError('not_found', 'No stroke data for this item');
  return strokes;
}

const converted = new Map<string, StrokeData>();

/** FR-273: the stroke data of a character that only the language's plugin draws (no database row). */
function pluginStrokes(itemKey: string): StrokeData | undefined {
  const code = itemKey.split(':')[0]!;
  const paths = languagePlugins.has(code)
    ? languagePlugins.get(code).strokes?.[itemKey]
    : undefined;
  if (!paths) return undefined;
  if (!converted.has(itemKey)) converted.set(itemKey, kanjiVgToHanziWriter(paths));
  return converted.get(itemKey);
}

/** FR-132: whether an owner has an uploaded clip, and whether it was made for today's reading. */
export async function uploadStatus(
  db: Queryable,
  ownerType: AudioOwnerType,
  ownerId: number,
): Promise<AuthoringAudioStatus> {
  const owner = await findAudioOwner(db, ownerType, ownerId);
  if (!owner) throw new AppError('not_found', `No such ${ownerType}`);
  const upload = await findUploadedAudio(db, ownerType, ownerId);
  return {
    uploaded: upload !== null,
    stale: !!upload && upload.text_hash !== spoken(owner).textHash,
  };
}

/**
 * FR-132: records `clip` (already transcoded) as the owner's uploaded recording, for the reading
 * it has now, replacing any earlier upload. Runs on `db`, inside the caller's transaction. The new
 * file is written first; the caller removes `replaced` once the transaction has committed and
 * `written` if it rolls back.
 */
export async function storeUploadedClip(
  db: Queryable,
  mediaDir: string,
  owner: { ownerType: AudioOwnerType; ownerId: number },
  clip: Uint8Array,
): Promise<{ written: string; replaced: string | null }> {
  const { ownerType, ownerId } = owner;
  const row = await lockAudioOwner(db, ownerType, ownerId);
  if (!row) throw new AppError('not_found', `No such ${ownerType}`);
  const { reading, textHash } = spoken(row);
  if (reading === '') {
    throw new AppError('bad_request', `This ${ownerType} has no reading to record`);
  }
  const before = await findUploadedAudio(db, ownerType, ownerId);
  const path = uploadedClipPath(ownerType, ownerId);
  await writeClip(mediaDir, path, clip);
  try {
    await upsertUploadedAudio(db, { ownerType, ownerId, path, textHash });
  } catch (err) {
    // No row points at the new file: remove it here, as the caller never learns its path.
    await removeClip(mediaDir, path).catch(() => {});
    throw err;
  }
  return { written: path, replaced: before?.path ?? null };
}

/**
 * FR-132, SDD section 11 (Uploads): an author's recording replaces the generated clip of an item
 * or sentence. The bytes are checked and transcoded to Opus (audioFiles.ts); only the result is
 * stored, under a generated name on the media volume.
 */
export async function uploadClip(
  pool: Pool,
  mediaDir: string,
  owner: { ownerType: AudioOwnerType; ownerId: number },
  bytes: Uint8Array,
): Promise<AuthoringAudioStatus> {
  // Unknown owners are refused before any transcoding work.
  if (!(await findAudioOwner(pool, owner.ownerType, owner.ownerId))) {
    throw new AppError('not_found', `No such ${owner.ownerType}`);
  }
  let clip: Buffer;
  try {
    clip = await transcodeUpload(bytes);
  } catch (err) {
    if (err instanceof AudioFileError) throw new AppError('bad_request', err.message);
    throw err;
  }
  let written: string | null = null;
  try {
    const result = await withTransaction(pool, async (db) => {
      const stored = await storeUploadedClip(db, mediaDir, owner, clip);
      written = stored.written;
      return stored;
    });
    if (result.replaced) await removeClip(mediaDir, result.replaced);
  } catch (err) {
    if (written) await removeClip(mediaDir, written).catch(() => {});
    throw err;
  }
  return { uploaded: true, stale: false };
}

/** FR-132: removes an owner's uploaded recording; the generated clip plays again. */
export async function removeUpload(
  pool: Pool,
  mediaDir: string,
  owner: { ownerType: AudioOwnerType; ownerId: number },
): Promise<AuthoringAudioStatus> {
  const { ownerType, ownerId } = owner;
  if (!(await findAudioOwner(pool, ownerType, ownerId))) {
    throw new AppError('not_found', `No such ${ownerType}`);
  }
  const path = await deleteUploadedAudio(pool, ownerType, ownerId);
  if (path) await removeClip(mediaDir, path);
  return { uploaded: false, stale: false };
}

/** The bytes of a stored clip. */
export function readClip(mediaDir: string, path: string): Promise<Buffer> {
  return readFile(join(mediaDir, path));
}
