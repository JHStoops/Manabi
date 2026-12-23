import { useContext, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import { useSettings } from '../../state/session';
import { BackLink } from './BackLink';
import { DictionaryWords } from './DictionaryWords';
import { Controls, SEARCH_DELAY_MS, useDebounced } from './itemList';
import { PageTitle } from '../../state/pageTitle';

// FR-263: look up any word of the course's full dictionary, whether the course has it or not.

export default function DictionaryPage() {
  const { t } = useTranslation();
  const { activeCourseId } = useSettings();
  const plugin = useContext(ActivePluginContext);
  const pluginStatus = useContext(ActivePluginStatusContext);
  // The Library's look-up box hands its word over in the address.
  const [params] = useSearchParams();
  const [search, setSearch] = useState(() => params.get('q') ?? '');
  const q = useDebounced(search, SEARCH_DELAY_MS).trim();

  if (activeCourseId === null) return <p>{t('dictionary.noCourse')}</p>;
  // Entries carry the course language (`lang`), so wait for the plugin; a failed load says so.
  if (pluginStatus === 'error') return <p role="alert">{t('app.courseLoadFailed')}</p>;
  if (pluginStatus === 'loading') return <p>{t('app.loading')}</p>;

  return (
    <>
      <BackLink to="/library">{t('area.library')}</BackLink>
      <PageTitle title={t('dictionary.title')} />
      <h1>{t('dictionary.title')}</h1>
      <Controls role="search" onSubmit={(e) => e.preventDefault()}>
        <label>
          {t('characters.search')}
          <input
            type="search"
            maxLength={100}
            value={search}
            placeholder={t('dictionary.searchHint')}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </Controls>
      <DictionaryWords query={q ? { courseId: activeCourseId, q } : null} lang={plugin?.code} />
      {!q && <p>{t('dictionary.intro')}</p>}
    </>
  );
}
