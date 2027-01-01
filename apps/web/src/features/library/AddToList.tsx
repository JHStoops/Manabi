import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import styled from '@emotion/styled';
import { ListPlus, X } from 'lucide-react';
import { floating } from '../../theme';
import { useTranslation } from 'react-i18next';
import { STUDY_LIST_NAME_MAX } from '@manabi/core';
import type { StudyListSummary } from '@manabi/core';
import { apiErrorMessage } from '../auth/ui';
import { useApi, useSettings } from '../../state/session';
import { Button, Field, MixedText, VisuallyHidden } from '../../ui';

// FR-250: "Add to list" on an item, wherever it is shown: a menu of the learner's lists in the
// active course plus "New list…", which names a list, creates it and adds the item.

const Wrap = styled.span`
  position: relative;
  display: inline-block;
`;

const Popup = styled.div<{ up: boolean; left: boolean }>`
  position: absolute;
  ${({ left }) => (left ? 'left: 0;' : 'right: 0;')}
  ${({ up }) => (up ? 'bottom: 100%;' : 'top: 100%;')}
  z-index: 30;
  display: flex;
  flex-direction: column;
  min-width: 14rem;
  max-width: calc(100vw - 2rem);
  max-height: 60vh;
  overflow-y: auto;
  padding: ${({ theme }) => theme.spacing(2)};
  ${({ theme }) => floating(theme)};
  margin: ${({ theme }) => theme.spacing(1)} 0;
  @media (max-height: 480px) {
    position: static;
    max-height: none;
  }
  form {
    display: flex;
    flex-direction: column;
  }
`;

const MenuItem = styled(Button)`
  width: 100%;
  justify-content: flex-start;
  text-align: left;
`;

const Message = styled.span<{ error: boolean }>`
  display: block;
  font-size: ${({ theme }) => theme.fontSizes.small};
  color: ${({ theme, error }) => (error ? theme.colors.text : theme.colors.textMuted)};
`;

// FR-250: the "Added to" note, a status region that is always in the page (so screen readers
// announce what lands in it), fixed at the top right and above the word card (z-index 20).
const Snackbar = styled.div`
  position: fixed;
  top: ${({ theme }) => theme.spacing(3)};
  right: ${({ theme }) => theme.spacing(3)};
  z-index: 40;
  max-width: calc(100vw - 2rem);
`;

const SnackbarBody = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing(2)};
  padding: ${({ theme }) => theme.spacing(2)} ${({ theme }) => theme.spacing(3)};
  ${({ theme }) => floating(theme)};
`;

const ADDED_MS = 8000;

export function AddToList({
  itemKey,
  label,
  up = false,
  compact = false,
}: {
  itemKey: string;
  /** The item as text, so each button names its item where many are listed. */
  label?: string;
  /** Opens the menu above the button (for a card pinned to the bottom of the screen). */
  up?: boolean;
  /** Icon only, for rows of a list; needs `label`. */
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const api = useApi();
  // shortcut: lists are the active course's; an item of another course (a mixed review's word
  // card) gets the API's "not found" error, pass the item's course here if that matters.
  const { activeCourseId } = useSettings();
  const [open, setOpen] = useState(false);
  // The menu grows toward the wider side of the screen, so it stays on screen at 360 px.
  const [left, setLeft] = useState(true);
  const [lists, setLists] = useState<StudyListSummary[] | null>(null);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  // A new object each time, so adding again restarts the timer.
  const [added, setAdded] = useState<{ text: string } | null>(null);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || activeCourseId === null) return;
    let current = true;
    setLists(null);
    api.GET('/api/v1/study-lists', { params: { query: { courseId: activeCourseId } } }).then(
      (found) => current && setLists(found.lists),
      (err) => {
        if (!current) return;
        setOpen(false);
        setMessage({ text: apiErrorMessage(t, err), error: true });
      },
    );
    return () => {
      current = false;
    };
  }, [api, open, activeCourseId, t]);

  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(null), ADDED_MS);
    return () => clearTimeout(timer);
  }, [added]);

  // Focus the first menu item (or the name field) once shown.
  useEffect(() => {
    if (open) popupRef.current?.querySelector<HTMLElement>('[role=menuitem], input')?.focus();
  }, [open, lists, naming]);

  // A click or focus outside closes the menu without moving focus.
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) =>
      !wrapRef.current?.contains(event.target as Node) && setOpen(false);
    document.addEventListener('mousedown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);

  if (activeCourseId === null) return null;

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  const toggle = () => {
    setMessage(null);
    setNaming(false);
    setName('');
    const box = buttonRef.current?.getBoundingClientRect();
    setLeft(!box || box.left + box.right < window.innerWidth);
    setOpen(!open);
  };

  async function add(list: { id: number; name: string }) {
    await api.PUT('/api/v1/study-lists/{id}/items/{itemKey}', {
      params: { path: { id: String(list.id), itemKey } },
      body: {},
    });
    setAdded({ text: t('studyLists.added', { name: list.name }) });
    close();
  }

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setMessage({ text: apiErrorMessage(t, err), error: true });
    } finally {
      setBusy(false);
    }
  }

  const create = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    void run(async () => {
      const list = await api.POST('/api/v1/study-lists', {
        body: { courseId: activeCourseId, name: name.trim() },
      });
      await add(list);
    });
  };

  // WAI-ARIA menu button: arrows, Home and End move between items; Escape closes.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation(); // A word card behind must stay open.
      close();
      return;
    }
    if (naming) return;
    const items = [...(popupRef.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = {
      ArrowDown: (at + 1) % items.length,
      ArrowUp: (at - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    }[event.key];
    if (next === undefined || items.length === 0) return;
    event.preventDefault();
    items[next]?.focus();
  };

  return (
    <Wrap ref={wrapRef}>
      <Button
        ref={buttonRef}
        type="button"
        variant="secondary"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
      >
        <ListPlus size={20} aria-hidden="true" />
        {/* Beside other rows of the same, the icon says it; the name is in the label. */}
        {!compact && <span aria-hidden={!!label}>{t('studyLists.add')}</span>}
        {label && (
          <VisuallyHidden>
            <MixedText text={t('studyLists.addItem', { item: label })} />
          </VisuallyHidden>
        )}
      </Button>
      {open && (
        <Popup ref={popupRef} up={up} left={left} onKeyDown={onKeyDown}>
          {naming ? (
            <form onSubmit={create}>
              <Field
                label={t('studyLists.name')}
                value={name}
                required
                maxLength={STUDY_LIST_NAME_MAX}
                onChange={(event) => setName(event.target.value)}
              />
              <Button type="submit" aria-disabled={busy || !name.trim()}>
                {t('studyLists.createAndAdd')}
              </Button>
              {message?.error && (
                <Message role="alert" error>
                  {message.text}
                </Message>
              )}
            </form>
          ) : lists === null ? (
            <p>{t('app.loading')}</p>
          ) : (
            <div role="menu" aria-label={t('studyLists.add')}>
              {lists.map((list) => (
                <MenuItem
                  key={list.id}
                  type="button"
                  variant="quiet"
                  role="menuitem"
                  tabIndex={-1}
                  aria-disabled={busy}
                  onClick={() => void run(() => add(list))}
                >
                  {list.name}
                </MenuItem>
              ))}
              <MenuItem
                type="button"
                variant="quiet"
                role="menuitem"
                tabIndex={-1}
                onClick={() => setNaming(true)}
              >
                {t('studyLists.newList')}
              </MenuItem>
            </div>
          )}
        </Popup>
      )}
      {message && !(open && naming && message.error) && (
        <Message role="alert" error>
          {message.text}
        </Message>
      )}
      <Snackbar role="status">
        {added && (
          <SnackbarBody>
            <span>{added.text}</span>
            <Button
              type="button"
              variant="quiet"
              aria-label={t('studyLists.dismiss')}
              onClick={() => setAdded(null)}
            >
              <X size={18} aria-hidden="true" />
            </Button>
          </SnackbarBody>
        )}
      </Snackbar>
    </Wrap>
  );
}
