import { ExternalLink, Phone, Send } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { formatPhone, useConfirmTelegram, useSaveTelegram } from '@/api/accounts';
import { ApiError } from '@/api/client';
import { describeError } from '@/api/errors';
import type { Profile } from '@/api/types';
import { Avatar } from '@/components/Avatar';
import { Notice } from '@/components/Notice';
import { TextField } from '@/components/TextField';
import { Action, Pill } from '@/components/ui';
import { confirm } from '@/lib/confirm';
import { normalCase } from '@/lib/groups';

// "What parents see of you", in a HolliHop teacher's Profile (spec 12.7): the
// school's photo, the phone number (the office's to change) and a Telegram
// username. The username takes two steps: it is saved, then the teacher opens
// its page and says it is theirs; parents see it only from then on. An API
// from before it, and everybody else's profile, has no `parent_card`.

// Whether its page was opened, kept for this tab: a phone may load the page
// again when the teacher comes back from Telegram.
const OPENED = 'mb.telegram.opened';
const wasOpened = (name: string) => {
  try {
    return sessionStorage.getItem(OPENED) === name;
  } catch {
    return false;
  }
};

export function ParentCard({ profile }: { profile: Profile }) {
  const card = profile.parent_card;
  const save = useSaveTelegram();
  const say = useConfirmTelegram();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const [openedNow, setOpenedNow] = useState<string | null>(null);
  if (!card) return null;
  const shown = card.telegram_username;
  const waiting = card.telegram_to_confirm;
  const opened = !!waiting && (openedNow === waiting || wasOpened(waiting));
  const problem = save.error ?? say.error;

  const edit = () => {
    setValue(waiting ?? shown ?? '');
    save.reset();
    say.reset();
    setEditing(true);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!value.trim() || save.isPending) return;
    say.reset();
    save.mutate(value.trim(), { onSuccess: () => setEditing(false) });
  };
  const remove = () =>
    confirm({
      title: 'Remove your Telegram username?',
      message: 'Parents won’t see it any more. They still see your phone number.',
      onConfirm: () => {
        say.reset();
        save.mutate(null, { onSuccess: () => setEditing(false) });
      },
    });
  const open = () => {
    say.reset();
    setOpenedNow(waiting);
    try {
      sessionStorage.setItem(OPENED, waiting!);
    } catch {
      // Not kept: they open it once more after a reload.
    }
  };
  const quiet = 't-footnote font-semibold text-accent hover:underline disabled:opacity-50';

  return (
    <section aria-labelledby="parents-see" className="rounded-card border border-line bg-surface p-5">
      <h2 id="parents-see" className="t-micro text-ink-2">
        What parents see of you
      </h2>
      <p className="t-footnote mb-4 mt-1 text-ink-2">All parents of your students see this.</p>
      <div className="flex items-start gap-4">
        <Avatar kind="teacher" firstName={profile.first_name} lastName={profile.last_name} id={profile.id} size={64} square photo={card.photo_url} />
        <div className="min-w-0 flex-1">
          <p className="t-headline text-ink">{normalCase(`${profile.first_name} ${profile.last_name}`)}</p>
          <p className="t-subhead mt-1.5 flex items-center gap-2 text-ink">
            <Phone size={15} className="shrink-0 text-ink-3" aria-hidden="true" />
            {card.phone ? formatPhone(card.phone) : <span className="text-ink-2">No phone number</span>}
          </p>
          {!editing && (
            <p className="t-subhead mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-ink">
              <Send size={15} className="shrink-0 text-ink-3" aria-hidden="true" />
              {shown || waiting ? <span className="min-w-0 break-all">@{shown ?? waiting}</span> : <span className="text-ink-2">No Telegram username</span>}
              {!shown && waiting && <Pill tone="watch">Parents don’t see it yet</Pill>}
            </p>
          )}
          <p className="t-footnote mt-2 text-ink-3">The photo and the number are the school’s. If one is wrong or missing, tell the office.</p>
        </div>
      </div>

      {editing ? (
        <form onSubmit={submit} className="mt-4 flex flex-col gap-3 border-t border-line pt-4" noValidate>
          <TextField
            label="Your Telegram username"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              save.reset();
            }}
            prefix="@"
            placeholder="name_surname"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            maxLength={80}
            error={save.error instanceof ApiError && ['invalid_telegram_username', 'telegram_username_taken'].includes(save.error.code) ? describeError(save.error) : null}
            hint={`All parents of your students will see it${shown ? ', once you confirm the new one' : ''}. It isn’t for signing in.`}
            autoFocus
          />
          {save.isError && !(save.error instanceof ApiError && ['invalid_telegram_username', 'telegram_username_taken'].includes(save.error.code)) && <Notice tone="error" message={describeError(save.error)} />}
          <div className="flex flex-wrap items-center gap-2.5">
            <Action type="submit" disabled={!value.trim() || save.isPending}>
              {save.isPending ? 'Saving…' : 'Save'}
            </Action>
            <Action variant="outline" onClick={() => setEditing(false)}>
              Cancel
            </Action>
          </div>
        </form>
      ) : (
        <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4">
          {waiting && (
            <>
              <p className="t-subhead text-ink">{opened ? 'Was that your page? Then parents can see it.' : 'One more step: open the page and check that it is yours.'}</p>
              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={`https://t.me/${encodeURIComponent(waiting)}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={open}
                  className={`inline-flex h-10 items-center justify-center gap-2 rounded-control px-4 text-[14px] font-bold ${opened ? 'border border-line-strong bg-surface text-ink hover:bg-surface-2' : 'lift bg-primary text-on-primary hover:bg-primary-hover'}`}>
                  Open my Telegram page <ExternalLink size={16} strokeWidth={2.2} aria-hidden="true" />
                </a>
                {opened && (
                  <Action onClick={() => say.mutate(waiting)} disabled={say.isPending}>
                    {say.isPending ? 'Saving…' : 'Yes, this is me'}
                  </Action>
                )}
              </div>
            </>
          )}
          {problem && <Notice tone="error" message={describeError(problem)} />}
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <button type="button" onClick={edit} className={quiet}>
              {waiting ? 'It isn’t mine, change it' : shown ? 'Change the username' : 'Add your Telegram username'}
            </button>
            {(shown || waiting) && (
              <button type="button" onClick={remove} disabled={save.isPending} className="t-footnote font-semibold text-bad hover:underline disabled:opacity-50">
                Remove it
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
