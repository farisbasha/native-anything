import { callAction } from '@/lib/action';
import type { ActionState } from '@/lib/auth/middleware';

// The actions of the original's app/(login)/actions.ts, called from the browser; the work is done by
// app/Http/Controllers/Actions/*.php. Signatures are the ones `useActionState` expects.
export const signIn = (_: ActionState, form: FormData) => callAction<ActionState>('signIn', form);
export const signUp = (_: ActionState, form: FormData) => callAction<ActionState>('signUp', form);
export const signOut = () => callAction<null>('signOut');
export const updatePassword = (_: ActionState, form: FormData) => callAction<ActionState>('updatePassword', form);
export const deleteAccount = (_: ActionState, form: FormData) => callAction<ActionState>('deleteAccount', form);
export const updateAccount = (_: ActionState, form: FormData) => callAction<ActionState>('updateAccount', form);
export const removeTeamMember = (_: ActionState, form: FormData) => callAction<ActionState>('removeTeamMember', form);
export const inviteTeamMember = (_: ActionState, form: FormData) => callAction<ActionState>('inviteTeamMember', form);
