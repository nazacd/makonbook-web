import { AtSign, Camera, GraduationCap, KeyRound, LogOut, Mail, Monitor, Moon, Pencil, Phone, Send, Sparkles, Sun, Volume2, VolumeX, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';

import { formatUzPhone, needsPhone } from '@/api/accounts';
import type { ParentCard } from '@/api/coming';
import { namesWaiting } from '@/api/consent';
import { useGoals } from '@/api/learning';
import { countryName } from '@/api/universities';
import { useMe, useParentCode } from '@/api/queries';
import type { Profile as ProfileType } from '@/api/types';
import { useAuth } from '@/auth/session';
import { EditProfile } from '@/components/accounts/EditProfile';
import { PhotoEditor } from '@/components/accounts/PhotoEditor';
import { Avatar } from '@/components/Avatar';
import { ShieldMark } from '@/components/brand/Logo';
import { AiSetting } from '@/components/consent/AiPermission';
import { GoalsModal } from '@/components/dashboard/GoalsModal';
import { UniversityBadge } from '@/components/onboarding/Crest';
import { SCENES } from '@/components/season/scenes';
import { Icon } from '@/components/Icon';
import { useProvePhone } from '@/components/shell/ProvePhone';
import { Skeleton } from '@/components/States';
import { Pill } from '@/components/ui';
import { ScreenTitle } from '@/layouts/AppShell';
import { useAppearance, useIsDark, type AppearanceMode } from '@/lib/appearance';
import { useNow } from '@/lib/clock';
import { normalCase, parseClassName } from '@/lib/groups';
import { formatDate, schoolDate } from '@/lib/schedule';
import { burst, SEASON_META, useReducedMotion, useSeason, useSeasonFx } from '@/lib/season';
import { chime, useSounds } from '@/lib/sounds';
import { useTitle } from '@/lib/title';

const MODES: { value: AppearanceMode; label: string; icon: LucideIcon }[] = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
];

// Who you are (after SatTashkent's profile: the photo, the name, the season's
// scene, how you sign in), your goals with the dream university, then your
// groups, the parent code and the settings: appearance, effects, sounds, sign out.
export function Profile() {
  useTitle('Profile');
  const profile = useMe().data as ProfileType; // RequireAuth only renders with a profile
  const { signOut } = useAuth();
  const appearance = useAppearance();
  const student = profile.kind === 'student';
  const parentCode = useParentCode(student);
  const phoneless = needsPhone(profile);
  const prove = useProvePhone();
  const goals = useGoals(student && !phoneless);
  const firstPassword = profile.has_password === false && !profile.must_change_password;
  const now = useNow();
  const [editGoals, setEditGoals] = useState(false);
  const [editing, setEditing] = useState(false);
  const [photo, setPhoto] = useState(false);
  const name = normalCase(`${profile.first_name} ${profile.last_name}`);
  const waiting = namesWaiting(profile);
  // A HolliHop teacher's: what parents of their students see (an API without it sends none).
  const parentCard = (profile as ParentCard).parent_card;
  const g = goals.data;
  const days = g?.exam_date ? Math.round((Date.parse(`${g.exam_date}T00:00:00Z`) - Date.parse(`${schoolDate(now)}T00:00:00Z`)) / 86_400_000) : null;

  const dream = g?.university ?? null;
  const settings = (
    <section className="rounded-card border border-line bg-surface p-5">
      <p className="t-micro mb-3 text-ink-2">Settings</p>
      <div role="radiogroup" aria-label="Appearance" className="flex rounded-full border border-line bg-surface-2 p-[3px]">
        {MODES.map((m) => {
          const on = appearance.mode === m.value;
          return (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => appearance.setMode(m.value)}
              className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold ${on ? 'bg-accent-tint text-accent' : 'text-ink-2 hover:text-ink'}`}>
              <Icon as={m.icon} size={15} className="text-current" />
              {m.label}
            </button>
          );
        })}
      </div>
      <SeasonalEffects />
      <Sounds />
      <AiSetting />
      <button type="button" onClick={() => void signOut()} className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-control border border-line text-[14px] font-bold text-bad hover:bg-bad-tint">
        <LogOut size={16} aria-hidden="true" /> Sign out
      </button>
    </section>
  );

  return (
    <div className="mx-auto w-full max-w-[1180px]">
      <ScreenTitle title="Profile" />
      <div className="grid gap-3.5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* Who you are (after SatTashkent's profile): the photo, the name and what to change, the season's scene at the right, then how you sign in. */}
        <section className="mb-snowrim relative overflow-hidden rounded-card border border-line bg-surface p-5 sm:p-6">
          <ProfileScene />
          <div className="relative flex flex-wrap items-start gap-5">
            <button type="button" onClick={() => setPhoto(true)} aria-label={profile.photo_url ? 'Change your photo' : 'Add a photo'} className="group relative shrink-0 rounded-[18px]">
              <Avatar kind={profile.kind} firstName={profile.first_name} lastName={profile.last_name} id={profile.id} size={148} square photo={profile.photo_url} />
              <span className="absolute -bottom-1.5 -right-1.5 flex size-9 items-center justify-center rounded-full border-2 border-surface bg-primary text-on-primary shadow-sm transition-transform group-hover:scale-105">
                <Camera size={16} aria-hidden="true" />
              </span>
            </button>
            <div className="min-w-0 pt-1">
              <h1 className="text-[28px] font-semibold leading-9 tracking-[-0.02em] text-ink">{name}</h1>
              <p className="t-subhead mt-0.5 flex flex-wrap items-center gap-2 text-ink-2">
                {student ? 'Student' : 'Teacher'}
                {profile.status === 'registered' ? <Pill tone="neutral">Free account</Pill> : <Pill tone="primary">SATMAKON {student ? 'student' : 'teacher'}</Pill>}
              </p>
              {(waiting.first_name || waiting.last_name) && (
                <p role="status" className="t-footnote mt-2 max-w-md text-ink-2">
                  <b className="font-semibold text-ink">{[waiting.first_name ?? profile.first_name, waiting.last_name ?? profile.last_name].join(' ')}</b>: our team will look at your new name first. Until then the old one stays.
                </p>
              )}
              <div className="mt-3.5 flex flex-wrap gap-2">
                <button type="button" onClick={() => setEditing(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-[13px] font-bold text-on-primary hover:bg-primary-hover">
                  <Pencil size={14} aria-hidden="true" /> Edit profile
                </button>
                <Link to="/profile/password" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line-strong bg-surface/80 px-4 text-[13px] font-bold text-ink backdrop-blur hover:bg-surface-2">
                  <KeyRound size={14} aria-hidden="true" /> {firstPassword ? 'Set password' : 'Change password'}
                </Link>
              </div>
            </div>
          </div>
          <dl className="relative mt-6 grid gap-4 sm:grid-cols-3">
            <Fact icon={AtSign} label="Username">
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="truncate">{profile.username ? profile.username : 'Not set'}</span>
                <Link to="/profile/username" aria-label={profile.username ? 'Change your username' : 'Set a username'} title={profile.username ? 'Change' : 'Set one'} className="shrink-0 rounded-[6px] p-1 text-ink-3 hover:bg-surface-2 hover:text-ink">
                  <Pencil size={13} aria-hidden="true" />
                </Link>
              </span>
              {waiting.username && <span className="t-caption block font-medium text-ink-2">{waiting.username} waits for our team to look at it</span>}
            </Fact>
            <Fact icon={Mail} label="Email">
              <span className="break-all">{profile.email ?? 'Not added'}</span>
            </Fact>
            <Fact icon={Phone} label="Phone">
              {profile.phone ? (
                formatPhone(profile.phone)
              ) : phoneless ? (
                <button type="button" onClick={prove} className="font-bold text-accent hover:underline">
                  Not proven yet, prove it
                </button>
              ) : (
                'Not provided'
              )}
            </Fact>
            {parentCard && (
              <Fact icon={Send} label="Telegram for parents">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate">{parentCard.telegram_username ? `@${parentCard.telegram_username}` : 'Not added'}</span>
                  <Link to="/profile/telegram-username" aria-label={parentCard.telegram_username ? 'Change your Telegram username' : 'Add your Telegram username'} title={parentCard.telegram_username ? 'Change' : 'Add'} className="shrink-0 rounded-[6px] p-1 text-ink-3 hover:bg-surface-2 hover:text-ink">
                    <Pencil size={13} aria-hidden="true" />
                  </Link>
                </span>
              </Fact>
            )}
          </dl>
          {parentCard && (
            <p className="t-footnote relative mt-4 text-ink-2">
              All parents of your students see your name and photo{parentCard.phone ? `, your phone number (${formatPhone(parentCard.phone)})` : ''} and your Telegram username. {parentCard.phone ? 'If the number is wrong, tell the office.' : ''}
            </p>
          )}
        </section>

        {student ? (
          <section className="mb-frostcorner relative overflow-hidden rounded-card border border-line bg-surface p-5">
            <p className="t-micro relative mb-3 text-ink-2">Goals</p>
            {/* The dream university: its logo, name and where it is. */}
            {dream ? (
              <Link to="/dream" className="relative -mx-1.5 mb-3 flex items-center gap-3 rounded-control px-1.5 py-1 hover:bg-surface-2" aria-label={`Your dream university: ${dream.name}. Change it`}>
                <UniversityBadge id={dream.id} name={dream.name} logo={dream.logo_url} size={52} />
                <span className="min-w-0">
                  <span className="t-headline block truncate text-ink">{dream.short_name ?? dream.name}</span>
                  <span className="t-footnote block truncate text-ink-2">{[dream.city, countryName(dream.country)].filter(Boolean).join(', ')}</span>
                </span>
              </Link>
            ) : (
              <Link to="/dream" className="relative mb-3 flex items-center gap-3 rounded-control border border-dashed border-line-strong px-3 py-2.5 hover:bg-surface-2">
                <span className="flex size-10 items-center justify-center rounded-full bg-accent-tint text-accent">
                  <GraduationCap size={19} aria-hidden="true" />
                </span>
                <span className="t-subhead font-semibold text-ink">Choose your dream university</span>
              </Link>
            )}
            <div className="relative rounded-control bg-surface-2 p-3.5">
              <p className="t-micro text-ink-3">Target score</p>
              <p className="t-number mt-1 text-[32px] leading-9 text-ink">{g?.target_total ?? 'Not set'}</p>
              {g?.target_math != null && g.target_rw != null && <p className="t-footnote text-ink-2">Math {g.target_math}, English {g.target_rw}</p>}
            </div>
            <div className="relative mt-2.5 rounded-control bg-surface-2 p-3.5">
              <p className="t-micro text-ink-3">Exam day</p>
              <p className="t-headline mt-1 flex flex-wrap items-center gap-2 text-ink">
                {g?.exam_date ? formatDate(g.exam_date) : 'Not set'}
                {days != null && days >= 0 && <Pill tone="primary">{days === 0 ? 'Today' : `${days} ${days === 1 ? 'day' : 'days'} left`}</Pill>}
              </p>
            </div>
            <div className="relative mt-3 flex flex-wrap items-center justify-between gap-2">
              <Link to="/" className="t-footnote text-ink-2 underline underline-offset-2 hover:text-ink">
                Manage goals on dashboard
              </Link>
              <button type="button" onClick={() => setEditGoals(true)} className="t-footnote inline-flex h-8 items-center gap-1.5 rounded-full border border-line-strong px-3 font-bold text-ink hover:bg-surface-2">
                <Pencil size={13} aria-hidden="true" /> Edit goals
              </button>
            </div>
          </section>
        ) : (
          settings
        )}
      </div>

      <div className="mt-3.5 grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
        <section className="mb-frostcorner mb-frost-light relative min-h-[180px] overflow-hidden rounded-card bg-[#1a3b73] p-5 text-white">
          <ShieldMark size={140} className="absolute -bottom-6 -right-4 text-white/10" />
          <p className="t-micro relative flex items-center gap-2 text-white/80">
            Groups <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px]">{profile.groups.length}</span>
          </p>
          {profile.groups.length === 0 ? (
            <p className="relative mt-3 text-[15px] text-white/85">{student ? 'You’re not in a SATMAKON group yet.' : 'No groups on your schedule yet.'}</p>
          ) : (
            <ul className="relative mt-3 flex flex-col gap-1.5">
              {profile.groups.map((gr) => (
                <li key={gr.id} className="text-[15px] font-semibold">
                  {parseClassName(gr.name, gr.discipline).title}
                  <span className="ml-2 text-[12px] font-medium text-white/70">{normalCase(gr.office)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        {student && (
          <section className="mb-snowrim relative overflow-hidden rounded-card bg-primary p-5 text-on-primary">
            <ShieldMark size={120} className="absolute -bottom-5 -right-3 text-white/10" />
            <p className="t-micro relative text-white/80">Parent code</p>
            <div className="relative mt-2 [&_*]:!text-white">
              <ParentCode code={parentCode.data?.code ?? null} failed={parentCode.isError} />
            </div>
          </section>
        )}
        {student && settings}
      </div>
      {editGoals && <GoalsModal goals={g} onClose={() => setEditGoals(false)} />}
      {editing && (
        <EditProfile
          profile={profile}
          onClose={() => setEditing(false)}
          onPhoto={() => {
            setEditing(false);
            setPhoto(true);
          }}
        />
      )}
      {photo && <PhotoEditor profile={profile} onClose={() => setPhoto(false)} />}
    </div>
  );
}

/** A fact under the header (username, email, phone): its icon in a chip, its name above. */
function Fact({ icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="t-micro text-ink-3">{label}</dt>
      <dd className="t-callout mt-1.5 flex min-w-0 items-center gap-2.5 text-ink">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-surface-2 text-ink-2">
          <Icon as={icon} size={15} className="text-current" />
        </span>
        <span className="min-w-0">{children}</span>
      </dd>
    </div>
  );
}

/** The season's scene at the header's right (SATMAKON's own drawings), a day or a night sky behind it. */
function ProfileScene() {
  const { season } = useSeason();
  const [fx] = useSeasonFx();
  const dark = useIsDark();
  if (!fx) return null;
  const Scene = SCENES[season];
  return (
    <div className="pf-scene hidden sm:block" data-dark={dark || undefined} aria-hidden="true">
      <Scene />
    </div>
  );
}

// The season's particles and scenes, on or off for this browser (the season
// itself is MakonBook's). Reduced motion turns them off regardless.
function SeasonalEffects() {
  const { season, holiday } = useSeason();
  const [on, setOn] = useSeasonFx();
  const reduced = useReducedMotion();
  const meta = SEASON_META[season];
  return (
    <div className="mt-4 flex items-center justify-between gap-4 border-t border-line pt-4">
      <div className="min-w-0">
        <p className="t-headline text-ink">Seasonal effects</p>
        <p className="t-footnote text-ink-2">
          {meta.label} ({meta.uz}): falling {meta.particles}
          {holiday ? `, and ${holiday.english.replace(/!$/, '')} this week` : ''}. The season itself is chosen by MakonBook.
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on && !reduced}
        disabled={reduced}
        onClick={() => {
          setOn(!on);
          if (!on) window.setTimeout(() => burst(18), 50);
        }}
        className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold ${on && !reduced ? 'border-primary/30 bg-accent-tint text-accent' : 'border-line bg-surface-2 text-ink-2'} disabled:opacity-60`}>
        <Sparkles size={14} aria-hidden="true" />
        {reduced ? 'Reduced motion' : on ? 'On' : 'Off'}
      </button>
    </div>
  );
}

// The achievement chime, on or off for this browser.
function Sounds() {
  const [on, setOn] = useSounds();
  return (
    <div className="mt-4 flex items-center justify-between gap-4 border-t border-line pt-4">
      <div className="min-w-0">
        <p className="t-headline text-ink">Sounds</p>
        <p className="t-footnote text-ink-2">A short chime when an achievement unlocks or a quest is done.</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={() => {
          setOn(!on);
          if (!on) window.setTimeout(() => chime('achievement'), 50);
        }}
        className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-semibold ${on ? 'border-primary/30 bg-accent-tint text-accent' : 'border-line bg-surface-2 text-ink-2'}`}>
        {on ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />}
        {on ? 'On' : 'Off'}
      </button>
    </div>
  );
}

// The five digits, for parents to enter in the MakonBook app's "Ota-onalar uchun".
function ParentCode({ code, failed }: { code: string | null; failed: boolean }) {
  return (
    <div>
      {code || failed ? (
        <p
          className={`t-number select-all text-[26px] leading-8 ${code ? 'text-ink' : 'text-ink-3'}`}
          style={{ letterSpacing: 6 }}
          aria-label={code ? `Parent code ${code.split('').join(' ')}` : undefined}>
          {code ?? '—'}
        </p>
      ) : (
        <Skeleton width={120} height={32} />
      )}
      <p className="t-caption mt-0.5 text-ink-3">Parents enter it in the MakonBook app, under “Ota-onalar uchun”.</p>
    </div>
  );
}

// "+998 90 123 45 67" for Uzbek numbers; others (from Telegram) as they are.
function formatPhone(phone: string): string {
  return phone.startsWith('+998') ? `+998 ${formatUzPhone(phone)}` : phone;
}
