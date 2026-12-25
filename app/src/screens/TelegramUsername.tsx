import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';

import { useSetTelegramUsername } from '@/api/bookings';
import { ApiError } from '@/api/client';
import type { ParentCard } from '@/api/coming';
import { describeError } from '@/api/errors';
import { useMe } from '@/api/queries';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { TextField } from '@/components/TextField';
import { ScreenTitle } from '@/layouts/AppShell';
import { useTitle } from '@/lib/title';
import { BackLink } from '@/screens/Username';

// "/profile/telegram-username": where parents can write to a teacher. Only
// for a teacher whose profile has `parent_card` (what their students' parents
// see); the API checks the name's form, and takes one with "@" or a link.

export function TelegramUsername() {
  useTitle('Telegram username');
  const navigate = useNavigate();
  const me = useMe().data;
  const card = (me as ParentCard | undefined)?.parent_card;
  const current = card?.telegram_username ?? '';
  const save = useSetTelegramUsername();
  const [value, setValue] = useState(current);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  if (me && !card) return <Navigate to="/profile" replace />;
  const typed = value.trim();
  const send = (username: string | null) => {
    if (save.isPending) return;
    setFieldError(null);
    setProblem(null);
    save.mutate(username, {
      onSuccess: () => void navigate('/profile'),
      onError: (e) => (e instanceof ApiError && e.code === 'invalid_telegram_username' ? setFieldError(describeError(e)) : setProblem(describeError(e))),
    });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (typed && typed.replace(/^@/, '') !== current) send(typed);
  };
  return (
    <div className="mx-auto w-full max-w-md">
      <BackLink />
      <ScreenTitle title="Telegram username" />
      <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
        <p className="t-body text-ink">All parents of your students will see it.</p>
        <TextField
          label="Telegram username"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setFieldError(null);
          }}
          prefix="@"
          placeholder="name_surname"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          maxLength={80}
          error={fieldError}
          hint="As in your Telegram settings. Parents tap it to write to you. It isn’t for signing in."
          autoFocus
        />
        {problem && <Notice tone="error" message={problem} />}
        <Button type="submit" label="Save" loading={save.isPending} disabled={!save.isPending && (!typed || typed.replace(/^@/, '') === current)} />
        {current && (
          <button type="button" onClick={() => send(null)} disabled={save.isPending} className="t-subhead -mt-2 self-center font-semibold text-bad hover:underline">
            Remove it
          </button>
        )}
      </form>
    </div>
  );
}
