import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivePluginContext, ActivePluginStatusContext } from '../../state/plugins';
import { useSettings } from '../../state/session';
import { useLoaded } from '../useLoaded';
import { BackLink } from './BackLink';
import { Card, Grid } from './TopicsPage';
import { PageTitle } from '../../state/pageTitle';
import { MixedText } from '../../ui';

// FR-248: study kanji by component. The active course's components shared by two or more kanji,
// as a grid with each component's name, meaning and learned count. FR-241: only with character
// study; the API lists none otherwise.

export default function ComponentsPage() {
  const { t } = useTranslation();
  const { activeCourseId } = useSettings();
  const plugin = useContext(ActivePluginContext);
  const pluginStatus = useContext(ActivePluginStatusContext);

  const { data: components, problem } = useLoaded(
    (api) =>
      activeCourseId === null
        ? null
        : api
            .GET('/api/v1/courses/{id}/components', {
              params: { path: { id: String(activeCourseId) } },
            })
            .then((list) => list.components),
    [activeCourseId],
  );

  if (activeCourseId === null) return <p>{t('components.noCourse')}</p>;
  if (problem) return <p role="alert">{problem}</p>;
  if (pluginStatus === 'error') return <p role="alert">{t('app.courseLoadFailed')}</p>;
  if (pluginStatus === 'none') return <p>{t('characters.unavailable')}</p>;
  if (!components || !plugin) return <p>{t('app.loading')}</p>;
  if (!plugin.features.characterStudy) return <p>{t('characters.unavailable')}</p>;

  return (
    <>
      <BackLink to="/library">{t('area.library')}</BackLink>
      <PageTitle title={t('components.title')} />
      <h1>{t('components.title')}</h1>
      {components.length === 0 && <p>{t('components.none')}</p>}
      <Grid>
        {components.map((c) => (
          <li key={c.component}>
            <Card to={`/library/components/${encodeURIComponent(c.component)}`}>
              <span lang={plugin.code}>{c.component}</span>
              {c.name && c.meaning && (
                <strong>
                  <MixedText text={t('components.named', { name: c.name, meaning: c.meaning })} />
                </strong>
              )}
              <small>{t('components.learned', { learned: c.learned, total: c.total })}</small>
            </Card>
          </li>
        ))}
      </Grid>
    </>
  );
}
