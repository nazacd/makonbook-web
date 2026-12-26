import { useAuth } from '@/auth/session';
import { AuthCard } from '@/components/brand/AuthCard';
import { Button } from '@/components/Button';
import { PhoneCode } from '@/components/accounts/PhoneCode';
import { useTitle } from '@/lib/title';
import { useMe } from '@/api/queries';
import { PasswordForm } from '@/components/PasswordForm';

export function ChoosePassword() {
  useTitle('Verify your phone');
  const { signOut, adopt } = useAuth();
  const phone = useMe().data?.phone;
  return (
    <AuthCard
      title="Verify your phone"
      subtitle="Confirm the phone number on your school account. You can keep your temporary password."
      aside={<Button label="Not you? Sign out" variant="plain" onClick={() => void signOut()} />}
    >
      <PhoneCode purpose="verify" loginPhone={phone ?? ''} onSignedIn={adopt} />
      <details className="mt-5">
        <summary className="cursor-pointer text-sm font-bold">Prefer to set a password?</summary>
        <PasswordForm forced />
      </details>
    </AuthCard>
  );
}
