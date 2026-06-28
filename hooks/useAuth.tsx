import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { captureError } from '@/lib/sentry';
import type { Database } from '@/types/database';

type UserRow = Database['public']['Tables']['users']['Row'];

interface AuthContextValue {
  session: Session | null;
  profile: UserRow | null;
  loading: boolean;
  hasGroup: boolean | null;
  sendOTP: (email: string) => Promise<void>;
  verifyOTP: (email: string, token: string) => Promise<void>;
  createProfile: (displayName: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshGroup: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function queryHasGroup(userId: string): Promise<boolean> {
  const { data } = await supabase
    .from('group_members')
    .select('id')
    .eq('user_id', userId)
    .limit(1)
    .maybeSingle();
  return data !== null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasGroup, setHasGroup] = useState<boolean | null>(null);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      setSession(newSession);

      if (!newSession) {
        setProfile(null);
        setHasGroup(null);
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase
          .from('users')
          .select('*')
          .eq('id', newSession.user.id)
          .maybeSingle();
        if (error) captureError(error);
        setProfile(data);

        if (data) {
          const groupExists = await queryHasGroup(newSession.user.id);
          setHasGroup(groupExists);
        } else {
          setHasGroup(null);
        }
      } catch (err) {
        captureError(err as Error);
        setProfile(null);
        setHasGroup(null);
      } finally {
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function sendOTP(email: string): Promise<void> {
    const { error } = await supabase.auth.signInWithOtp({ email });
    if (error) {
      console.error('[sendOTP] status:', (error as any).status);
      console.error('[sendOTP] message:', error.message);
      console.error('[sendOTP] full:', JSON.stringify(error, null, 2));
      throw error;
    }
  }

  async function verifyOTP(email: string, token: string): Promise<void> {
    const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
    if (error) throw error;
  }

  async function createProfile(displayName: string): Promise<void> {
    if (!session) throw new Error('No active session');
    const values: Database['public']['Tables']['users']['Insert'] = {
      id: session.user.id,
      phone_number: session.user.phone ?? null,
      display_name: displayName.trim(),
    };
    const { error } = await supabase.from('users').upsert(values, { onConflict: 'id' });
    if (error) throw error;
    const { data } = await supabase
      .from('users')
      .select('*')
      .eq('id', session.user.id)
      .single();
    setProfile(data);
    // New user has no group yet — trigger onboarding redirect
    setHasGroup(false);
  }

  async function signOut(): Promise<void> {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }

  async function refreshGroup(): Promise<void> {
    if (!session?.user.id) return;
    const groupExists = await queryHasGroup(session.user.id);
    setHasGroup(groupExists);
  }

  async function refreshProfile(): Promise<void> {
    if (!session?.user.id) return;
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', session.user.id)
      .maybeSingle();
    if (error) captureError(error);
    if (data) setProfile(data);
  }

  return (
    <AuthContext.Provider
      value={{ session, profile, loading, hasGroup, sendOTP, verifyOTP, createProfile, signOut, refreshGroup, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
