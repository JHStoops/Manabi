import { datasets } from './datasets';

it('downloads every dataset over https', () => {
  const urls = Object.values(datasets).flatMap((d) => d.urls);
  expect(urls.filter((u) => !u.startsWith('https://'))).toEqual([]);
});
