import { ApiError } from './client';

// The wording for errors any screen can hit, the same as the mobile app's
// src/lib/api/errors.ts. Screens handle the codes that belong to one of their
// fields (wrong_password next to the password field, and so on) themselves
// and fall back to this. Branch on `code`, never on `message`.

function minutes(seconds: number | undefined): string {
  const m = Math.max(1, Math.ceil((seconds ?? 60) / 60));
  if (m < 60) return m === 1 ? '1 minute' : `${m} minutes`;
  const h = Math.ceil(m / 60);
  return h === 1 ? '1 hour' : `${h} hours`;
}

export function describeError(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Something went wrong. Please try again.';
  switch (error.code) {
    case 'network':
      return "Can't reach SATMAKON. Check your internet connection and try again.";
    case 'account_locked':
      return `Too many wrong passwords. For your security, try again in ${minutes(error.retryAfter)}.`;
    case 'rate_limited':
      return `Too many attempts. Try again in ${minutes(error.retryAfter)}.`;
    case 'password_change_required':
      return 'Choose your own password first.';
    case 'forbidden':
      return 'This isn’t available for your account.';
    case 'not_found':
      return 'That isn’t here any more.';
    case 'sms_unavailable':
      return 'We can’t send text messages right now. Please try again a little later.';
    case 'invalid_phone':
      return 'Enter an Uzbek mobile number, like 90 123 45 67.';
    case 'invalid_code':
      return 'That code isn’t right. Check the SMS and try again.';
    case 'code_expired':
      return 'That code has expired. Ask for a new one.';
    case 'too_many_tries':
      return 'Too many wrong codes. Ask for a new one.';
    case 'invalid_ticket':
      return 'That took too long. Please start again.';
    case 'weak_password':
      return 'Use 8 to 128 characters, and not your phone number.';
    case 'invalid_profile':
      return 'Enter your first name and surname (up to 60 characters each).';
    case 'name_not_allowed':
      return 'That name can’t be used here. Choose another one.';
    case 'ai_not_allowed':
      return 'You chose not to send your text to an AI, so this is off. You can change that in your Profile.';
    case 'muted':
      return 'Several of your messages were taken down today, so you can’t write for a while.';
    case 'invalid_email':
      return 'Enter a valid email address.';
    case 'email_unavailable':
      return 'We can’t send emails right now. Please try again a little later, or continue with Google.';
    case 'email_taken':
      return 'An account already uses this email. Sign in instead, or reset your password.';
    case 'invalid_telegram':
      return 'Telegram sign-in didn’t work this time. Try again, or use another way.';
    case 'invalid_telegram_username':
      return 'That isn’t a Telegram username. It has 5 to 32 letters, numbers or underscores, like @name_surname.';
    case 'telegram_username_taken':
      return 'Another teacher has this username already. Check the spelling, or tell the office.';
    case 'telegram_username_changed':
      return 'Your username was changed somewhere else, maybe on your phone. Look at it again.';
    case 'telegram_unavailable':
      return 'Telegram isn’t available right now. Use another way.';
    case 'telegram_taken':
      return 'That Telegram account is already linked to another SATMAKON account.';
    case 'photo_too_large':
      return 'That photo is too big. Choose a smaller picture.';
    case 'support_slot_taken':
      return 'Somebody was faster: that time is taken now.';
    case 'support_students_busy':
      return 'Somebody has another lesson then.';
    case 'support_full':
      return 'There aren’t enough places left in that lesson.';
    case 'no_support_teacher':
      return 'You don’t have a support teacher yet. Please ask the office.';
    case 'invalid_photo':
      return 'That file isn’t a picture we can use. Try a JPEG or PNG.';
    case 'phone_required':
      return 'Prove your phone number first to open this.';
    case 'phone_already_set':
      return 'Your account already has a phone number.';
    case 'telegram_no_phone':
      return 'Telegram didn’t share your phone number. Try again and allow it, or use an SMS code.';
    case 'google_taken':
      return 'That Google account is already linked to another SATMAKON account.';
    case 'google_unavailable':
      return 'Google sign-in isn’t available right now. Use your phone number.';
    case 'no_account':
      return 'No SATMAKON account has this number. Create one instead.';
    case 'rating_closed':
      return 'This lesson’s time to be rated is over.';
    case 'not_lesson_day':
      return 'The group has no lesson on that day.';
    case 'enrolled_only':
      return 'This is for SATMAKON students. Enrol at SATMAKON and it opens for you.';
    case 'exam_not_over':
      return 'The answer sheet opens when the exam is over.';
    case 'exam_published':
      return 'The results are out now: correct a paper instead, with a reason.';
    case 'exam_not_published':
      return 'The results aren’t out yet: change the paper on the answer sheet.';
    case 'appeal_closed':
      return 'A re-check is asked for once, within a few days of the results, and this one can’t be asked for now.';
    case 'appeal_answered':
      return 'This re-check has been answered already.';
    case 'invalid_exam':
      // The API's words name the student and what is missing.
      return error.message;
    case 'invalid_support':
      // The API's words say which field and why (outside the hours, too long…).
      return error.message.charAt(0).toUpperCase() + error.message.slice(1) + (/[.!?]$/.test(error.message) ? '' : '.');
    case 'support_requested':
      return 'You’ve asked this teacher for this topic already.';
    case 'support_too_many':
      return 'You have the most requests open at once. Take one back, or wait until a lesson is over.';
    case 'support_too_late':
      return 'It’s too close to the start to cancel here. Tell your teacher if you can’t come.';
    case 'support_closed':
      return 'That lesson is over or cancelled, so it can’t be changed now.';
    case 'support_clash':
      return 'You have another session at that time.';
    case 'not_support_teacher':
      return 'Support lessons are for the teachers the office made support teachers.';
    // The Foundation course's practice (spec 41.8).
    case 'marker_unavailable':
      return 'Checking is not available right now. Try again in a minute.';
    // A teacher's own homework: the API's words say what is wrong with the file, the question or the choice.
    // This month's limit: over, or only this file is too long for what is left.
    case 'invalid_homework':
    case 'import_month_limit':
      return error.message;
    case 'set_state':
      return 'This PDF is still being read. Try again when it is done.';
    case 'import_off':
      return 'Reading PDFs is switched off for now.';
    case 'import_day_limit':
      return 'No more PDFs can be read for now. Your saved sets still work.';
    case 'lesson_locked':
      return 'This isn’t open yet. Your teacher opens it for your class, or finish the lesson before.';
    case 'no_extra_practice':
      return 'There are no more exercises like these right now. Go back to the steps, then try the level check again.';
    case 'no_items':
      return 'This part of the lesson has no exercises.';
    case 'not_markable':
      return 'The app can’t check these exercises yet. Do them on paper for now.';
    case 'attempt_finished':
      return 'This practice is finished already.';
    case 'item_final':
      return 'This exercise is finished already.';
    case 'students_only':
      return 'Practice is for students.';
    case 'not_foundation_group':
    case 'not_course_group':
      return 'This group studies another course.';
    // The lesson flow (spec 42.3): another teacher, or a second tap, got there first.
    case 'place_not_ready':
      return 'This can’t start now: the place before it isn’t done, or another one is being learnt. The group’s place is up to date now.';
    case 'place_not_learning':
      return 'This isn’t being learnt any more. The group’s place is up to date now.';
    case 'extra_stop_not_here':
      return 'An extra stop can’t go here now. The group’s place is up to date now.';
    case 'nothing_to_undo':
      return 'There is nothing to undo.';
    case 'flow_changed':
      return 'Someone changed the group’s place a moment ago. Look at it again before you undo.';
    case 'reason_required':
      return 'Write why the group moves this far. It is needed for a change of 3 lessons or more.';
    // Homework mistakes (spec 43): the revision page words these itself, with the time or the open problem.
    case 'tutor_limit':
      return 'You have used all your questions to Mako for today. You can ask him again tomorrow.';
    case 'tutor_unavailable':
    case 'tutor_busy':
      return 'Mako can’t answer now. Try again a little later.';
    case 'similar_done':
      return 'You have solved all the similar problems for this mistake.';
    case 'similar_open':
      return 'You already have a similar problem open. Finish it first.';
    case 'position_retired':
      return 'The group’s lesson is set with Start learning and Confirm done now.';
    default:
      if (error.status >= 500) return 'SATMAKON is having a problem right now. Please try again in a moment.';
      return error.requestId
        ? `Something went wrong. If it keeps happening, tell the office this code: ${error.requestId}`
        : 'Something went wrong. Please try again.';
  }
}
