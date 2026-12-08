import type { Queryable } from '../../db/db';
import * as q from './queries';
import { followDeviceTimeZone } from './service';
import type { AuthContext } from './service';

// FR-163: a zone header the database rejected is not looked up again.

const db = {} as Queryable;
const auth = () => ({ userId: 1, user: { time_zone: 'Asia/Tokyo' } }) as unknown as AuthContext;

describe('followDeviceTimeZone', () => {
  let known: jest.SpyInstance;
  let set: jest.SpyInstance;
  beforeEach(() => {
    known = jest.spyOn(q, 'isKnownTimeZone').mockResolvedValue(false);
    set = jest.spyOn(q, 'setTimeZone').mockResolvedValue(undefined as never);
  });
  afterEach(() => jest.restoreAllMocks());

  it('asks the database about a rejected zone only once', async () => {
    await followDeviceTimeZone(db, auth(), 'Mars/Olympus');
    await followDeviceTimeZone(db, auth(), 'Mars/Olympus');
    expect(known).toHaveBeenCalledTimes(1);
    expect(set).not.toHaveBeenCalled();
  });

  it('does not remember an accepted zone as rejected', async () => {
    known.mockResolvedValue(true);
    const a = auth();
    await followDeviceTimeZone(db, a, 'Europe/Paris');
    expect(a.user.time_zone).toBe('Europe/Paris');
    expect(set).toHaveBeenCalledWith(db, 1, 'Europe/Paris');
  });

  it('never remembers or looks up junk that is not a string or is over 64 characters', async () => {
    const long = 'x'.repeat(65);
    await followDeviceTimeZone(db, auth(), long);
    await followDeviceTimeZone(db, auth(), long);
    await followDeviceTimeZone(db, auth(), undefined);
    expect(known).not.toHaveBeenCalled();
  });

  it('forgets rejected zones once it holds 1000, so memory stays bounded', async () => {
    for (let i = 0; i < 1000; i++) await followDeviceTimeZone(db, auth(), `Fake/Zone${i}`);
    expect(known).toHaveBeenCalledTimes(1000);
    // The 1001st rejection clears the set first, so the first zone is looked up again.
    await followDeviceTimeZone(db, auth(), 'Fake/Extra');
    await followDeviceTimeZone(db, auth(), 'Fake/Zone0');
    expect(known).toHaveBeenCalledTimes(1002);
    // ...while the newest is remembered.
    await followDeviceTimeZone(db, auth(), 'Fake/Zone0');
    expect(known).toHaveBeenCalledTimes(1002);
  });

  it('looks a rejected zone up again after an hour', async () => {
    const now = jest.spyOn(Date, 'now');
    // A day on: the first call clears whatever earlier tests left and restarts the hour.
    const start = Date.now() + 86_400_000;
    now.mockReturnValue(start);
    await followDeviceTimeZone(db, auth(), 'Hour/Test');
    now.mockReturnValue(start + 3_600_000);
    await followDeviceTimeZone(db, auth(), 'Hour/Test');
    expect(known).toHaveBeenCalledTimes(1);
    now.mockReturnValue(start + 3_600_001 + 3_600_000);
    await followDeviceTimeZone(db, auth(), 'Hour/Test');
    expect(known).toHaveBeenCalledTimes(2);
  });
});
