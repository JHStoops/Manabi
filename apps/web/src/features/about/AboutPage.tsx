import { useEffect, useState } from 'react';
import styled from '@emotion/styled';
import { useTranslation } from 'react-i18next';
import type { DatasetList, StorySummary } from '@manabi/core';
import { apiErrorMessage } from '../auth/ui';
import { safeHref, WebLink } from '../../ui';
import { well } from '../../theme';
import { useApi } from '../../state/session';
import { PageTitle } from '../../state/pageTitle';

// The MIT licence requires this notice to ship with Hanzi Writer, which is in the bundle.
const HANZI_WRITER_LICENCE = `The MIT License (MIT)

Copyright (c) 2014 David Chanin

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;

// The ISC licence requires the same of Lucide's icons.
const LUCIDE_LICENCE = `ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.`;

// Wraps on narrow screens instead of scrolling sideways.
const OFL_URL = 'https://openfontlicense.org';

const Licence = styled.pre`
  ${({ theme }) => well(theme)};
  padding: ${({ theme }) => theme.spacing(4)};
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-size: ${({ theme }) => theme.fontSizes.small};
`;

const Page = styled.div`
  max-width: 760px;
  margin: 0 auto;
`;

/**
 * FR-230, NFR-62, PRD section 6: the imported datasets with the version, licence and attribution
 * stored on their latest import run, then the Hanzi Writer licence and the Kokoro and Silero credits.
 */
export default function AboutPage() {
  const { t } = useTranslation();
  const api = useApi();
  const [datasets, setDatasets] = useState<DatasetList['datasets'] | null>(null);
  const [stories, setStories] = useState<StorySummary[]>([]);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    api.GET('/api/v1/datasets').then(
      (body) => setDatasets(body.datasets),
      (err: unknown) => setProblem(apiErrorMessage(t, err)),
    );
    // FR-253, FR-230: story credits; the section is simply absent when this fails or is empty.
    api.GET('/api/v1/stories').then(
      (body) => setStories(body.stories),
      () => undefined,
    );
  }, [api, t]);

  return (
    <Page>
      <PageTitle title={t('about.title')} />
      <h1>{t('about.title')}</h1>
      <section aria-labelledby="about-datasets">
        <h2 id="about-datasets">{t('about.datasets')}</h2>
        {problem && <p role="alert">{problem}</p>}
        {datasets?.length === 0 && <p>{t('about.noDatasets')}</p>}
        <ul>
          {datasets?.map((d) => (
            <li key={`${d.importer}:${d.attribution}`}>
              {t('about.dataset', {
                attribution: d.attribution,
                version: d.datasetVersion,
                licence: d.licence,
              })}
            </li>
          ))}
        </ul>
      </section>
      {stories.length > 0 && (
        <section aria-labelledby="about-stories">
          <h2 id="about-stories">{t('about.stories')}</h2>
          <ul>
            {stories.map((s) => (
              <li key={s.key}>
                {t('about.story', {
                  title: s.title,
                  source: s.credit.source,
                  licence: s.credit.licence,
                })}
                {safeHref(s.credit.url) && (
                  <>
                    {' '}
                    <WebLink href={s.credit.url} rel="noreferrer">
                      {s.credit.url}
                    </WebLink>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="about-software">
        <h2 id="about-software">{t('about.software')}</h2>
        <p>{t('about.hanziWriter')}</p>
        <Licence>{HANZI_WRITER_LICENCE}</Licence>
        <p>{t('about.lucide')}</p>
        <Licence>{LUCIDE_LICENCE}</Licence>
        <p>{t('about.rubik')}</p>
        <p>
          {t('about.andika')}{' '}
          <WebLink href={OFL_URL} rel="noreferrer">
            {OFL_URL}
          </WebLink>
        </p>
        <p>
          {t('about.badScript')}{' '}
          <WebLink href={OFL_URL} rel="noreferrer">
            {OFL_URL}
          </WebLink>
        </p>
        <p>{t('about.kokoro')}</p>
        <p>{t('about.silero')}</p>
      </section>
    </Page>
  );
}
