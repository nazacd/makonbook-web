// The automatic check (spec 33) as the mock plays it: a few made-up rules in
// place of Claude, enough to see every state on screen. A message with
// "stupid", "idiot", "loser" or "ahmoq" is an insult; "hurt myself" is
// self-harm; a phone number or a t.me link in a public chat is contact
// details or spam; a name with any of those, or "admin", is refused.

const INSULT = /\b(stupid|idiot|loser|dumb|ahmoq|тупой)\b/i;
const SELF_HARM = /hurt myself|kill myself/i;
const PHONE = /\+?998[\s-]?\d{2}[\s-]?\d{3}/;
const LINK = /t\.me\/|instagram\.com\//i;

/** What the check makes of a text: { allowed, category }. where: global, match, direct, or a kind (name, cup_name, deck). */
function judge(text, where = 'global') {
  const t = String(text || '');
  if (SELF_HARM.test(t)) return { allowed: false, category: 'self_harm' };
  if (INSULT.test(t)) return { allowed: false, category: 'insult' };
  if (where !== 'direct' && LINK.test(t)) return { allowed: false, category: 'spam' };
  if (where !== 'direct' && PHONE.test(t)) return { allowed: false, category: 'personal_info' };
  if ((where === 'name' || where === 'cup_name') && /\badmin|moderator\b/i.test(t)) return { allowed: false, category: 'impersonation' };
  return { allowed: true, category: 'none' };
}

/** How long the mock takes to answer, so "Checking" is seen. */
const DELAY = 900;

module.exports = { judge, DELAY };
