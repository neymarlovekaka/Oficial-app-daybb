import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

function isValidSupabaseUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' ||
      (parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'))
    );
  } catch {
    return false;
  }
}

export const isSupabaseConfigured =
  isValidSupabaseUrl(rawUrl) && rawAnonKey.length >= 20;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(rawUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/**
 * Determines whether the authenticated user should see the 6-step Ivi onboarding.
 * - Explicitly completed (`onboarding_complete === true`) -> skip onboarding.
 * - Explicitly pending (`onboarding_complete === false`) -> show onboarding.
 * - Undefined (e.g. brand-new OAuth user or pre-existing account):
 *   if account was created within the last 2 minutes -> show onboarding;
 *   otherwise treat as existing account and skip straight to Home.
 */
export function shouldShowOnboardingForUser(
  user: User,
  localOnboardingComplete?: boolean
): boolean {
  const metaFlag = user.user_metadata?.onboarding_complete;
  if (metaFlag === true || localOnboardingComplete === true) {
    return false;
  }
  if (metaFlag === false) {
    return true;
  }

  const createdTs = Date.parse(user.created_at ?? '');
  if (Number.isFinite(createdTs)) {
    const ageMs = Date.now() - createdTs;
    return ageMs < 2 * 60 * 1000;
  }

  return false;
}

export function getDisplayNameFromUser(user: User | null): string {
  if (!user) return 'Você';
  const metaName =
    typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name.trim()
      : typeof user.user_metadata?.name === 'string'
      ? user.user_metadata.name.trim()
      : '';
  if (metaName) return metaName.slice(0, 60);
  if (user.email) {
    const prefix = user.email.split('@')[0]?.trim();
    if (prefix) return prefix.slice(0, 40);
  }
  return 'Você';
}

export function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos. Confira seus dados e tente novamente.';
  }
  if (lower.includes('user already registered') || lower.includes('already exists')) {
    return 'Já existe uma conta com esse e-mail. Tente entrar!';
  }
  if (lower.includes('email not confirmed')) {
    return 'Confirme seu e-mail antes de entrar (verifique sua caixa de entrada ou spam).';
  }
  if (lower.includes('password should be at least')) {
    return 'A senha precisa ter pelo menos 6 caracteres.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Muitas tentativas em sequência. Aguarde um pouquinho e tente de novo.';
  }
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    return 'Esse método de login ainda não foi ativado no painel do Supabase.';
  }
  if (lower.includes('invalid email') || lower.includes('unable to validate email')) {
    return 'Digite um e-mail válido.';
  }
  return 'Não foi possível concluir agora. Verifique sua conexão e tente novamente.';
}
