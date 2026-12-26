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
  const ticket = sessionStorage.getItem(pendingKey);
  const back = sessionStorage.getItem(returnKey) === String(me.id);
  const claim = useMutation({
    mutationFn: (key: string) => request('/me/placement/claim', { ticket: key }),
    onSuccess: () => {
      sessionStorage.removeItem(pendingKey);
      sessionStorage.setItem(returnKey, String(me.id));
      client.removeQueries({ queryKey: ['placement', me.id] });
      navigate(due && !enrolled ? '/onboarding' : '/training-hall', { replace: true });
    },
  });
  if (ticket)
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 p-6">
        <h1 className="text-3xl font-bold">Save your Level Check</h1>
        <p>
          Save this result to {me.first_name} {me.last_name} and practice your missed questions.
        </p>
        {claim.isError && <p role="alert">{claim.error.message}</p>}
        <Button label="Save to my account" loading={claim.isPending} onClick={() => claim.mutate(ticket)} />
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
