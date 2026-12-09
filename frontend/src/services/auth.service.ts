import type { AuthError, Session, User } from '@supabase/supabase-js';
import { getSupabaseClient } from '../lib/supabaseClient';

export interface SignUpResult {
  user: User | null;
  session: Session | null;
  needsEmailConfirmation: boolean;
}

function formatAuthError(error: AuthError): Error {
  const msg = error.message.toLowerCase();
  if (msg.includes('invalid login credentials')) {
    return new Error('Incorrect email or password. Please check your credentials and try again.');
  }
  if (msg.includes('email not confirmed')) {
    return new Error(
      'Your email is not confirmed yet. Check your inbox or disable "Confirm email" in Supabase Authentication settings.'
    );
  }
  if (msg.includes('user already registered')) {
    return new Error('An account with this email already exists. Try signing in instead.');
  }
  return new Error(error.message);
}

export async function signUpWithEmail(
  email: string,
  password: string,
  fullName: string
): Promise<SignUpResult> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: {
      data: {
        full_name: fullName.trim(),
      },
    },
  });

  if (error) {
    throw formatAuthError(error);
  }

  return {
    user: data.user,
    session: data.session,
    needsEmailConfirmation: Boolean(data.user && !data.session),
  };
}

export async function signInWithEmail(email: string, password: string): Promise<Session> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error) {
    throw formatAuthError(error);
  }

  if (!data.session) {
    throw new Error('Sign in succeeded, but no active session was returned.');
  }

  return data.session;
}

export async function signOutUser(): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw formatAuthError(error);
  }
}
