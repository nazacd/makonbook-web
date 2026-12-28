import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { useGoals } from '@/api/learning';
import { meKey } from '@/api/queries';
import type { Profile } from '@/api/types';
import { pendingKey, returnKey, request } from '@/api/placement';
import { GoalsModal } from './dashboard/GoalsModal';
import { useAuth } from '@/auth/session';
import { Button } from './Button';

// Only a student who has passed the phone gate can attach an anonymous run.
// Confirm the account explicitly on shared classroom devices.
export function StudentEntry({ me }: { me: Profile }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const client = useQueryClient();
  const { signOut } = useAuth();
  const enrolled = me.status === 'enrolled';
  const [dismissed, setDismissed] = useState(false);
  const due = me.onboarded === false;
  const goals = useGoals(enrolled && due);
  // One ticket, or two from the online full test (space-separated hex).
  const tickets = (sessionStorage.getItem(pendingKey) ?? '').split(' ').filter(Boolean);
  const back = sessionStorage.getItem(returnKey) === String(me.id);
  const claim = useMutation({
    mutationFn: async (keys: string[]) => {
      for (const key of keys) {
        await request('/me/placement/claim', { ticket: key });
        // Kept one by one, so trying again after a failure sends only what is left.
        const left = (sessionStorage.getItem(pendingKey) ?? '').split(' ').filter((t) => t && t !== key);
        if (left.length) sessionStorage.setItem(pendingKey, left.join(' '));
        else sessionStorage.removeItem(pendingKey);
      }
    },
    onSuccess: () => {
      sessionStorage.removeItem(pendingKey);
      sessionStorage.setItem(returnKey, String(me.id));
      client.removeQueries({ queryKey: ['placement', me.id] });
      navigate(due && !enrolled ? '/onboarding' : '/training-hall', { replace: true });
    },
  });
  if (tickets.length)
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 p-6">
        <h1 className="text-3xl font-bold">{tickets.length > 1 ? 'Save your Level Checks' : 'Save your Level Check'}</h1>
        <p>
          Save {tickets.length > 1 ? 'these results' : 'this result'} to {me.first_name} {me.last_name} and practice your missed questions.
        </p>
        {claim.isError && <p role="alert">{claim.error.message}</p>}
        <Button label="Save to my account" loading={claim.isPending} onClick={() => claim.mutate(tickets)} />
        <Button label="Use another account" variant="plain" onClick={() => void signOut()} />
        <Button
          label="Continue without saving"
          variant="plain"
          onClick={() => {
            sessionStorage.removeItem(pendingKey);
            navigate('/', { replace: true });
          }}
        />
      </main>
    );
  if (due && !enrolled && pathname !== '/onboarding' && (pathname === '/' || back)) return <Navigate to="/onboarding" replace />;
  if (back && (!due || enrolled) && pathname !== '/training-hall') return <Navigate to="/training-hall" replace />;
  return (
    <>
      <Outlet />
      {due && enrolled && !dismissed && goals.data && (
        <GoalsModal
          goals={goals.data}
          first
          onClose={() => {
            setDismissed(true);
            void client.invalidateQueries({ queryKey: meKey });
          }}
        />
      )}
    </>
  );
}
