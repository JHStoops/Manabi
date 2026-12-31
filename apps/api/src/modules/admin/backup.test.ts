import * as fsp from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { folderStats, lastDumpAt } from './backup';

// Lets a test replace readdir (the fs/promises exports cannot be spied on).
jest.mock('node:fs/promises', () => ({
  ...jest.requireActual<typeof fsp>('node:fs/promises'),
  readdir: jest.fn(),
}));
const readdirMock = fsp.readdir as unknown as jest.Mock;
const realReaddir = jest.requireActual<typeof fsp>('node:fs/promises').readdir;

// #387: FR-202. A file that vanishes between the listing and its stat must not fail the scan.
describe('folder scans racing file removal', () => {
  let dir: string;

  beforeEach(async () => {
    dir = await fsp.mkdtemp(join(tmpdir(), 'manabi-scan-'));
    await fsp.writeFile(join(dir, 'kept.opus'), 'abc');
  });

  afterEach(async () => {
    readdirMock.mockReset();
    await fsp.rm(dir, { recursive: true, force: true });
  });

  it('skips a file removed after folderStats listed it', async () => {
    readdirMock.mockImplementation(async (...args: Parameters<typeof realReaddir>) => {
      const entries = (await realReaddir(...args)) as unknown as object[];
      // 'gone.opus' is in the listing but not on disk.
      return [...entries, { name: 'gone.opus', parentPath: dir, isFile: () => true }];
    });
    expect(await folderStats(dir)).toEqual({ files: 1, bytes: 3 });
  });

  it('skips a dump removed after lastDumpAt listed it', async () => {
    readdirMock.mockResolvedValue(['manabi-20260101-000000.sql.gz']);
    expect(await lastDumpAt(dir)).toBeNull();
  });
});
