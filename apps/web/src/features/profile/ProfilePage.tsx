import { useContext, useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import styled from '@emotion/styled';
import { useTheme } from '@emotion/react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  colorModeSchema,
  dailyGoalSchema,
  learnerSettingsSchema,
  MAX_NEW_ITEM_CAP,
  MAX_REVIEW_CAP,
  readingAnnotationModeSchema,
  textSizeSchema,
  themeSchema,
  updateMeRequestSchema,
} from '@manabi/core';
import type { Theme as ThemeName, User, z } from '@manabi/core';
import { ActivePluginContext, useFeatures } from '../../state/plugins';
import { useApi, useSession, useSessionDispatch } from '../../state/session';
import { fieldEdge, floating, panel, tapTarget, themeFor, visuallyHidden } from '../../theme';
import type { ManabiTheme } from '../../theme';
import { apiErrorMessage } from '../auth/ui';
import { Avatar, Button, Field, Select } from '../../ui';
import SessionsList from '../auth/SessionsList';
import DataSettings from './DataSettings';
import Badges from '../social/Badges';
import SignOutButton from '../auth/SignOutButton';
import { PageTitle } from '../../state/pageTitle';

// The active course changes only by enrolling, so PATCH /me refuses it.
const editable = learnerSettingsSchema.omit({ activeCourseId: true });
type Settings = z.infer<typeof editable>;
/** Fields edited in this tab; a cleared cap holds '' so validation can flag it. */
type Changes = Partial<Omit<Settings, 'newItemCap' | 'reviewCap'>> & {
  newItemCap?: number | '';
  reviewCap?: number | '';
};

const GOALS = dailyGoalSchema.options.map((goal) => goal.value);

// Side by side while both fit. The widths are in rem, so with larger text the second column goes
// below the first instead of off the screen (WCAG 1.4.4).
const Columns = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: ${({ theme }) => theme.spacing(5)};
  > * {
    flex: 1 1 min(21.25rem, 100%);
    min-width: 0;
  }
  > :first-of-type {
    flex: 999 1 min(26rem, 100%);
  }
`;

const Header = styled.header`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(4)};
  margin-bottom: ${({ theme }) => theme.spacing(5)};
  h1,
  p {
    margin: 0;
  }
  p {
    color: ${({ theme }) => theme.colors.textMuted};
  }
  > div {
    min-width: 0;
    overflow-wrap: anywhere;
  }
`;

/** Badges, sessions and account data, beside the settings where there is room. */
const Side = styled.div`
  display: grid;
  gap: ${({ theme }) => theme.spacing(5)};
  min-width: 0;
  > section {
    ${({ theme }) => panel(theme)};
    padding: ${({ theme }) => theme.spacing(5)};
    h2 {
      margin: 0 0 ${({ theme }) => theme.spacing(3)};
    }
  }
  > p {
    margin: 0;
    text-align: center;
  }
`;

/** One group of settings: a panel of rows, each with its label left and its control right. */
const Group = styled.fieldset`
  ${({ theme }) => panel(theme)};
  margin: 0 0 ${({ theme }) => theme.spacing(5)};
  padding: ${({ theme }) => theme.spacing(5)};
  > legend {
    float: left;
    width: 100%;
    margin-bottom: ${({ theme }) => theme.spacing(2)};
    padding: 0;
    font-size: ${({ theme }) => theme.fontSizes.title};
    font-weight: 600;
    & + * {
      clear: both;
    }
  }
  > label {
    ${({ theme }) => tapTarget(theme)};
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
    gap: ${({ theme }) => theme.spacing(4)};
    margin: 0;
    padding: ${({ theme }) => theme.spacing(2)} 0;
    color: ${({ theme }) => theme.colors.text};
    font-size: ${({ theme }) => theme.fontSizes.body};
    font-weight: 400;
    > input:not([type='checkbox'], [type='color']),
    > select {
      flex: 0 1 14rem;
      min-width: 0;
      width: 50%;
    }
    > input[type='number'] {
      flex-basis: 6rem;
    }
  }
  > label + label {
    border-top: 1px solid ${({ theme }) => theme.colors.border};
  }
  input[type='color'] {
    width: 52px;
    height: 44px;
    padding: 4px;
    border: 1px solid ${({ theme }) => fieldEdge(theme)};
    border-radius: ${({ theme }) => theme.radii.small};
    background: ${({ theme }) => theme.colors.surface};
    cursor: pointer;
  }
`;

/** A native checkbox drawn as a switch; the knob's place says on or off, not only the color. */
const Switch = styled.input`
  && {
    appearance: none;
    flex: none;
    position: relative;
    width: 52px;
    height: 32px;
    margin: 0;
    border: 0;
    border-radius: ${({ theme }) => theme.radii.pill};
    background: ${({ theme }) => fieldEdge(theme)};
    cursor: pointer;
    transition: background 120ms;
    @media (forced-colors: active) {
      forced-color-adjust: none;
      border: 1px solid ButtonBorder;
      background: Canvas;
    }
  }
  &::after {
    content: '';
    position: absolute;
    top: 4px;
    left: 4px;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: ${({ theme }) => theme.colors.surface};
    transition: transform 120ms;
    @media (forced-colors: active) {
      background: ButtonText;
    }
  }
  &&:checked {
    background: ${({ theme }) => theme.colors.primary};
    @media (forced-colors: active) {
      background: Highlight;
    }
  }
  &:checked::after {
    transform: translateX(20px);
  }
`;

const Themes = styled.div`
  padding: ${({ theme }) => theme.spacing(2)} 0 ${({ theme }) => theme.spacing(4)};
  > div {
    display: grid;
    gap: ${({ theme }) => theme.spacing(2)};
    grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
    margin-top: ${({ theme }) => theme.spacing(3)};
  }
  label {
    ${({ theme }) => tapTarget(theme)};
    position: relative;
    display: grid;
    gap: ${({ theme }) => theme.spacing(2)};
    padding: ${({ theme }) => theme.spacing(2)};
    border: 1px solid ${({ theme }) => theme.colors.border};
    border-radius: ${({ theme }) => theme.radii.medium};
    font-size: ${({ theme }) => theme.fontSizes.small};
    font-weight: 500;
    text-align: center;
    cursor: pointer;
    &:has(input:checked) {
      border-color: ${({ theme }) => theme.colors.primary};
      box-shadow: inset 0 0 0 1px ${({ theme }) => theme.colors.primary};
      font-weight: 700;
      @media (forced-colors: active) {
        outline: 3px solid Highlight;
      }
    }
    &:has(input:focus-visible) {
      outline: 3px solid ${({ theme }) => theme.colors.primary};
      outline-offset: 2px;
    }
  }
  input {
    ${visuallyHidden};
  }
`;

const Swatch = styled.span<{ of: ManabiTheme }>`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
  align-items: end;
  height: 48px;
  padding: 8px;
  border-radius: ${({ theme }) => theme.radii.small};
  background: ${({ of }) => of.colors.background};
  /* The colors are what it shows. */
  forced-color-adjust: none;
  box-shadow: inset 0 0 0 1px ${({ of }) => of.colors.border};
  i {
    height: 16px;
    border-radius: 5px;
    background: ${({ of }) => of.colors.primary};
  }
  i:first-of-type {
    grid-column: 1 / -1;
    height: 8px;
    width: 60%;
    background: ${({ of }) => of.colors.text};
  }
  i:last-of-type {
    background: ${({ of }) => of.sectionColors[1]};
  }
`;

/** The themes as they look, in the light or dark the learner has on. */
function ThemePicker(props: { value: ThemeName; onChange: (name: ThemeName) => void }) {
  const { t } = useTranslation();
  const { mode } = useTheme();
  return (
    <Themes role="radiogroup" aria-labelledby="theme-label">
      <span id="theme-label">{t('profile.theme')}</span>
      <div>
        {themeSchema.options.map((name) => (
          <label key={name}>
            <input
              type="radio"
              name="theme"
              value={name}
              checked={props.value === name}
              onChange={() => props.onChange(name)}
            />
            <Swatch of={themeFor(name, mode, false)} aria-hidden="true">
              <i />
              <i />
              <i />
            </Swatch>
            {t(`profile.themes.${name}`)}
          </label>
        ))}
      </div>
    </Themes>
  );
}

/** With unsaved changes it stays in view: above the tab bar on phones, at the bottom elsewhere. */
const Save = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(4)};
  p {
    margin: 0;
  }
  &[data-unsaved='true'] {
    ${({ theme }) => floating(theme)};
    position: sticky;
    bottom: calc(76px + env(safe-area-inset-bottom));
    z-index: 3;
    padding: ${({ theme }) => theme.spacing(3)};
    border-radius: ${({ theme }) => theme.radii.large};
    button {
      flex: 1;
    }
    p:empty {
      margin-left: -${({ theme }) => theme.spacing(4)};
    }
    @media (min-width: 768px) {
      bottom: ${({ theme }) => theme.spacing(4)};
    }
    /* On a short or zoomed screen it would cover the settings (WCAG 2.4.11). */
    @media (max-height: 480px) {
      position: static;
    }
  }
`;

function Toggle(props: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label>
      {props.label}
      <Switch
        type="checkbox"
        checked={props.checked}
        onChange={(e) => props.onChange(e.target.checked)}
      />
    </label>
  );
}

function Choice<T extends string | number>(props: {
  label: string;
  value: T;
  options: readonly T[];
  optionLabel: (option: T) => string;
  onChange: (value: T) => void;
}) {
  return (
    <label>
      {props.label}
      <Select
        value={String(props.value)}
        onChange={(e) => props.onChange(props.options.find((o) => String(o) === e.target.value)!)}
      >
        {props.options.map((option) => (
          <option key={option} value={option}>
            {props.optionLabel(option)}
          </option>
        ))}
      </Select>
    </label>
  );
}

// FR-007, Product Spec section 11: the learner's profile and settings, saved through PATCH /me.
// Most settings are stored here and take effect in the features that read them. Only the fields
// changed in this tab are sent, so an open tab does not undo changes saved elsewhere.
function SettingsForm({ user }: { user: User }) {
  const { t } = useTranslation();
  const api = useApi();
  const dispatch = useSessionDispatch();
  const theme = useTheme();
  const features = useFeatures();
  const plugin = useContext(ActivePluginContext);
  // null: unchanged.
  const [displayName, setDisplayName] = useState<string | null>(null);
  const [changes, setChanges] = useState<Changes>({});
  const [invalid, setInvalid] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  // WCAG 3.3.1: a refused save goes to the first field to put right, which its message describes.
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (invalid.length > 0)
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [invalid]);

  const set = (patch: Changes) => {
    setSaved(false);
    setChanges((current) => ({ ...current, ...patch }));
  };
  const s = { ...editable.parse(user.settings), ...changes };
  const fieldErrors: Record<string, string> = {
    displayName: t('invite.noDisplayName'),
    avatarInitial: t('profile.badInitial'),
    newItemCap: t('profile.badCap', { min: 0, max: MAX_NEW_ITEM_CAP }),
    reviewCap: t('profile.badCap', { min: 1, max: MAX_REVIEW_CAP }),
  };
  /** aria props and message for a field that can be invalid. */
  const check = (key: string) => {
    const bad = invalid.includes(key);
    return {
      props: { 'aria-invalid': bad, 'aria-describedby': bad ? `${key}-error` : undefined },
      message: bad && <p id={`${key}-error`}>{fieldErrors[key]}</p>,
    };
  };

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setSaved(false);
    setProblem(null);
    const parsed = updateMeRequestSchema.safeParse({
      ...(displayName !== null && { displayName }),
      settings: changes,
    });
    setInvalid(parsed.success ? [] : parsed.error.issues.map((i) => String(i.path.at(-1))));
    if (!parsed.success) return;
    setBusy(true);
    try {
      dispatch({ type: 'signedIn', user: await api.PATCH('/api/v1/me', { body: parsed.data }) });
      setDisplayName(null);
      setChanges({});
      setSaved(true);
    } catch (err) {
      setProblem(apiErrorMessage(t, err));
    }
    setBusy(false);
  }

  const name = check('displayName');
  const initial = check('avatarInitial');
  const newCap = check('newItemCap');
  const reviewCap = check('reviewCap');

  const group = (legend: string, children: ReactNode) => (
    <Group>
      <legend>{legend}</legend>
      {children}
    </Group>
  );

  return (
    <form ref={form} onSubmit={save} noValidate>
      {group(
        t('profile.groups.profile'),
        <>
          <Field
            label={t('invite.displayName')}
            value={displayName ?? user.displayName}
            maxLength={100}
            {...name.props}
            onChange={(e) => {
              setSaved(false);
              setDisplayName(e.target.value);
            }}
          />
          {name.message}
          <label>
            {t('profile.avatarColor')}
            {/* Null derives the color from the name; the picker shows the theme color until set. */}
            <input
              type="color"
              value={s.avatarColor ?? theme.colors.primary}
              onChange={(e) => set({ avatarColor: e.target.value })}
            />
          </label>
          <Field
            label={t('profile.avatarInitial')}
            value={s.avatarInitial ?? ''}
            {...initial.props}
            onChange={(e) => set({ avatarInitial: e.target.value || null })}
          />
          {initial.message}
          <p>
            <Link to="/change-password">{t('changePassword.submit')}</Link>
          </p>
        </>,
      )}
      {group(
        t('profile.groups.study'),
        <>
          <Choice
            label={t('invite.dailyGoal')}
            value={s.dailyGoal}
            options={GOALS}
            optionLabel={(count) => t('invite.goalXp', { count })}
            onChange={(dailyGoal) => set({ dailyGoal })}
          />
          <Field
            label={t('profile.newItemCap')}
            type="number"
            min={0}
            max={MAX_NEW_ITEM_CAP}
            value={s.newItemCap}
            {...newCap.props}
            onChange={(e) => set({ newItemCap: e.target.value && Number(e.target.value) })}
          />
          {newCap.message}
          <Field
            label={t('profile.reviewCap')}
            type="number"
            min={1}
            max={MAX_REVIEW_CAP}
            value={s.reviewCap}
            {...reviewCap.props}
            onChange={(e) => set({ reviewCap: e.target.value && Number(e.target.value) })}
          />
          {reviewCap.message}
          {((features.characterStudy && features.strokeDrawing) || features.letterTracing) && (
            <Toggle
              label={t('profile.drawingExercises')}
              checked={s.drawingExercises}
              onChange={(drawingExercises) => set({ drawingExercises })}
            />
          )}
          <Toggle
            label={t('profile.preferWordBank')}
            checked={s.preferWordBank}
            onChange={(preferWordBank) => set({ preferWordBank })}
          />
          {/* WCAG 2.1.4 */}
          <Toggle
            label={t('profile.answerShortcuts')}
            checked={s.answerShortcuts}
            onChange={(answerShortcuts) => set({ answerShortcuts })}
          />
        </>,
      )}
      {group(
        t('profile.groups.display'),
        <>
          <ThemePicker value={s.theme} onChange={(theme) => set({ theme })} />
          <Choice
            label={t('profile.colorMode')}
            value={s.colorMode}
            options={colorModeSchema.options}
            optionLabel={(mode) => t(`profile.colorModes.${mode}`)}
            onChange={(colorMode) => set({ colorMode })}
          />
          {/* FR-241 */}
          {features.readingAnnotations && (
            <>
              <Choice
                label={plugin?.readingAnnotationsLabel ?? t('profile.readingAnnotations')}
                // Learned items are characters: without them "unlearned only" marks every word.
                value={
                  !features.characterStudy && s.readingAnnotations === 'unlearned'
                    ? 'always'
                    : s.readingAnnotations
                }
                options={readingAnnotationModeSchema.options.filter(
                  (mode) => features.characterStudy || mode !== 'unlearned',
                )}
                optionLabel={(mode) => t(`profile.readingAnnotationModes.${mode}`)}
                onChange={(readingAnnotations) => set({ readingAnnotations })}
              />
              <Choice
                label={t('profile.targetTextSize', { language: plugin?.name })}
                value={s.targetTextSize}
                options={textSizeSchema.options}
                optionLabel={(size) => t(`profile.textSizes.${size}`)}
                onChange={(targetTextSize) => set({ targetTextSize })}
              />
            </>
          )}
        </>,
      )}
      {group(
        t('profile.groups.soundMotion'),
        <>
          <Toggle
            label={t('profile.soundEffects')}
            checked={s.soundEffects}
            onChange={(soundEffects) => set({ soundEffects })}
          />
          <Toggle
            label={t('profile.audioAutoplay')}
            checked={s.audioAutoplay}
            onChange={(audioAutoplay) => set({ audioAutoplay })}
          />
          <Toggle
            label={t('profile.reducedMotion')}
            checked={s.reducedMotion}
            onChange={(reducedMotion) => set({ reducedMotion })}
          />
        </>,
      )}
      {group(
        t('profile.groups.social'),
        <>
          <Toggle
            label={t('profile.appearOnLeaderboard')}
            checked={s.appearOnLeaderboard}
            onChange={(appearOnLeaderboard) => set({ appearOnLeaderboard })}
          />
          <Toggle
            label={t('profile.allowNudges')}
            checked={s.allowNudges}
            onChange={(allowNudges) => set({ allowNudges })}
          />
        </>,
      )}
      {problem && <p role="alert">{problem}</p>}
      <Save data-unsaved={displayName !== null || Object.keys(changes).length > 0}>
        <Button type="submit" aria-disabled={busy}>
          {t('profile.save')}
        </Button>
        <p role="status">{saved ? t('profile.saved') : ''}</p>
      </Save>
    </form>
  );
}

export default function ProfilePage() {
  const { t } = useTranslation();
  const { user } = useSession();
  return (
    <>
      <Header>
        {user && (
          <Avatar
            name={user.displayName}
            color={user.settings.avatarColor}
            initial={user.settings.avatarInitial}
            size={64}
          />
        )}
        <div>
          <PageTitle title={t('area.profile')} />
          <h1>{t('area.profile')}</h1>
          {user && <p>{user.displayName}</p>}
        </div>
      </Header>
      <Columns>
        {user && <SettingsForm user={user} />}
        <Side>
          <Badges />
          <SessionsList />
          <DataSettings />
          <SignOutButton />
          <p>
            <Link to="/about">{t('about.link')}</Link>
          </p>
        </Side>
      </Columns>
    </>
  );
}
