// Keep the public picker choice across sign-up, provider redirects and phone
// verification in this tab. Only onboarding can commit a goal to the account.
const key = 'satmakon.landingGoal';

export function rememberLandingGoal(search: string) {
  const params = new URLSearchParams(search);
  const university = params.get('university');
  const target = Number(params.get('target'));
  const valid = Number.isInteger(target) && target >= 400 && target <= 1600 && target % 10 === 0;
  const goal = new URLSearchParams();
  if (university && university.length <= 256) goal.set('university', university);
  if (valid) goal.set('target', String(target));
  try {
    if (goal.size) sessionStorage.setItem(key, goal.toString());
    else clearLandingGoal();
  } catch { /* Storage is optional. */ }
}

export function landingGoal() {
  try {
    const params = new URLSearchParams(sessionStorage.getItem(key) ?? '');
    return { university: params.get('university'), target: Number(params.get('target')) };
  } catch {
    return { university: null, target: 0 };
  }
}

export function clearLandingGoal() {
  try {
    sessionStorage.removeItem(key);
  } catch { /* Storage is optional. */ }
}
