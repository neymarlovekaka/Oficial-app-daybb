import { useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  isSupabaseConfigured,
  supabase,
  translateAuthError,
} from '../lib/supabase';
import { DaybbIcon } from './DaybbIcon';

export type AuthMode = 'signup' | 'login';

interface AuthViewProps {
  initialMode?: AuthMode;
  onSignupSuccessPendingEmail?: (email: string) => void;
}

function SoftHeart() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="#DE6496"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M12 20.5s-7.5-4.7-7.5-10.3C4.5 7.4 6.6 5.5 9.1 5.5c1.4 0 2.5.7 2.9 1.7.4-1 1.5-1.7 2.9-1.7 2.5 0 4.6 1.9 4.6 4.7 0 5.6-7.5 10.3-7.5 10.3z" />
    </svg>
  );
}

export function AuthView({
  initialMode = 'signup',
  onSignupSuccessPendingEmail,
}: AuthViewProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [direction, setDirection] = useState<'next' | 'prev'>('next');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(true);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [showResetBox, setShowResetBox] = useState(false);

  const isSignup = mode === 'signup';
  const isBusy = submitting;

  const switchMode = (nextMode: AuthMode) => {
    if (nextMode === mode) return;
    setDirection(nextMode === 'login' ? 'next' : 'prev');
    setMode(nextMode);
    setErrorMsg(null);
    setInfoMsg(null);
    setShowResetBox(false);
  };

  const ensureConfigured = (): boolean => {
    if (!isSupabaseConfigured || !supabase) {
      setErrorMsg(
        'Conecte seu Supabase definindo vite_supabase_url e vite_supabase_anon_key nas variáveis de ambiente para ativar login e cadastro reais.'
      );
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim().slice(0, 80);

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Digite um e-mail válido.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('A senha precisa ter pelo menos 6 caracteres.');
      return;
    }

    if (isSignup) {
      if (cleanName.length < 2) {
        setErrorMsg('Digite seu nome completo para continuar.');
        return;
      }
      if (!acceptedTerms) {
        setErrorMsg('Aceite os Termos de Uso e Política de Privacidade para criar sua conta.');
        return;
      }
    }

    if (!ensureConfigured() || !supabase) return;

    setSubmitting(true);
    try {
      if (isSignup) {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              full_name: cleanName,
              onboarding_complete: false,
            },
          },
        });

        if (error) {
          setErrorMsg(translateAuthError(error.message));
          return;
        }

        // If email confirmation is enabled on Supabase, session may be null until verified.
        if (!data.session) {
          onSignupSuccessPendingEmail?.(cleanEmail);
          setInfoMsg(
            'Conta criada! Enviamos um link de confirmação para o seu e-mail. Depois de confirmar, entre aqui para ver a apresentação da Ivi.'
          );
          setMode('login');
          setPassword('');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) {
          setErrorMsg(translateAuthError(error.message));
        }
      }
    } catch {
      setErrorMsg('Sem conexão no momento. Tente novamente em instantes.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setShowResetBox(true);
      setErrorMsg('Digite seu e-mail acima para receber o link de redefinição de senha.');
      return;
    }

    if (!ensureConfigured() || !supabase) return;

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: window.location.origin,
      });
      if (error) {
        setErrorMsg(translateAuthError(error.message));
      } else {
        setShowResetBox(false);
        setInfoMsg('Enviamos um link para redefinir sua senha. Confira seu e-mail!');
      }
    } catch {
      setErrorMsg('Não foi possível enviar o e-mail de recuperação agora.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-full w-full flex-col bg-[linear-gradient(180deg,#FDF0F6_0%,#FFF7FB_42%,#FDEEF5_100%)] px-6 pb-8 pt-[max(24px,env(safe-area-inset-top))]">
      <div
        key={mode}
        className={`${
          direction === 'next' ? 'daybb-slide-next' : 'daybb-slide-prev'
        } my-auto flex w-full flex-col items-center justify-start`}
      >
        {/* Mascot sitting above soft pastel cloud matching reference screenshots */}
        <div className="relative flex flex-col items-center">
          <div className="relative flex h-[156px] w-[184px] items-center justify-center">
            <svg
              aria-hidden="true"
              viewBox="0 0 220 76"
              className="pointer-events-none absolute -bottom-1 h-[62px] w-[176px] drop-shadow-[0_10px_22px_rgba(208,92,137,0.14)]"
            >
              <path
                d="M36 62C18 62 10 49 17 37C23 27 36 25 46 30C52 15 72 10 87 19C98 6 125 6 136 20C152 11 174 18 178 33C192 29 208 38 206 51C204 60 194 64 182 64H36Z"
                fill="url(#iviCloudGrad)"
                stroke="#F2D7E5"
                strokeWidth="2"
              />
              <defs>
                <linearGradient id="iviCloudGrad" x1="110" y1="8" x2="110" y2="64" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#FFFFFF" />
                  <stop offset="1" stopColor="#FBE6F1" />
                </linearGradient>
              </defs>
            </svg>
            <img
              src={isSignup ? '/assets/ivi/ivi_hearts_happy.png' : '/assets/ivi/ivi_wave_sit.png'}
              alt="Mascote Ivi"
              className="daybb-float relative z-10 h-[144px] w-auto object-contain"
            />
          </div>

          {/* Brand wordmark */}
          <div className="mt-2 flex items-center gap-1.5">
            <span
              className={`text-[28px] font-extrabold leading-none tracking-[-0.025em] ${
                isSignup ? 'text-[#C85382]' : 'text-[#241724]'
              }`}
            >
              Ivi
            </span>
            <DaybbIcon name="bunny" size={24} />
            {!isSignup && <SoftHeart />}
          </div>

          <h1 className="mt-2.5 text-center text-[25px] font-extrabold leading-[1.18] tracking-[-0.02em] text-[#241724]">
            {isSignup ? 'Criar sua conta' : 'Bem-vindo(a) de volta!'}
          </h1>
          <p className="mt-1 text-center text-[14px] font-medium text-[#6B5D6B]">
            {isSignup
              ? 'Comece sua jornada com a Ivi!'
              : 'Entre para continuar sua jornada com a Ivi.'}
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-6 flex w-full flex-col gap-3.5" noValidate>
          {isSignup && (
            <label className="flex flex-col gap-1.5">
              <span className="text-[13.5px] font-bold text-[#241724]">Nome completo</span>
              <div className="flex h-[48px] items-center gap-2.5 rounded-[12px] border border-[#E2D9DF] bg-white px-3.5 shadow-[0_1px_3px_rgba(36,23,36,0.03)] transition-colors focus-within:border-[#D05C89] focus-within:ring-2 focus-within:ring-[#D05C89]/15">
                <UserIcon size={18} strokeWidth={1.9} className="shrink-0 text-[#857A85]" />
                <input
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Seu nome"
                  maxLength={80}
                  disabled={isBusy}
                  className="h-full w-full bg-transparent text-[14.5px] font-medium text-[#241724] placeholder:text-[#968B96] outline-none"
                />
              </div>
            </label>
          )}

          <label className="flex flex-col gap-1.5">
            <span className="text-[13.5px] font-bold text-[#241724]">E-mail</span>
            <div className="flex h-[48px] items-center gap-2.5 rounded-[12px] border border-[#E2D9DF] bg-white px-3.5 shadow-[0_1px_3px_rgba(36,23,36,0.03)] transition-colors focus-within:border-[#D05C89] focus-within:ring-2 focus-within:ring-[#D05C89]/15">
              <Mail size={18} strokeWidth={1.9} className="shrink-0 text-[#857A85]" />
              <input
                type="email"
                autoComplete="email"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                disabled={isBusy}
                className="h-full w-full bg-transparent text-[14.5px] font-medium text-[#241724] placeholder:text-[#968B96] outline-none"
              />
            </div>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[13.5px] font-bold text-[#241724]">Senha</span>
            <div className="flex h-[48px] items-center gap-2.5 rounded-[12px] border border-[#E2D9DF] bg-white px-3.5 shadow-[0_1px_3px_rgba(36,23,36,0.03)] transition-colors focus-within:border-[#D05C89] focus-within:ring-2 focus-within:ring-[#D05C89]/15">
              <Lock size={18} strokeWidth={1.9} className="shrink-0 text-[#857A85]" />
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                disabled={isBusy}
                className="h-full w-full bg-transparent text-[14.5px] font-medium text-[#241724] placeholder:tracking-[0.14em] placeholder:text-[#443944] outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="flex shrink-0 items-center gap-1 rounded-md px-1 py-1 text-[12.5px] font-medium text-[#756A75] transition-colors hover:text-[#241724]"
              >
                {showPassword ? (
                  <EyeOff size={16} strokeWidth={1.9} />
                ) : (
                  <Eye size={16} strokeWidth={1.9} />
                )}
                <span>{showPassword ? 'Ocultar' : 'Mostrar'}</span>
              </button>
            </div>
          </label>

          {isSignup ? (
            <div className="mt-0.5 flex items-center gap-2.5">
              <button
                type="button"
                role="checkbox"
                aria-checked={acceptedTerms}
                aria-label="Aceito os Termos de Uso e Política de Privacidade"
                onClick={() => setAcceptedTerms((v) => !v)}
                className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border transition-colors ${
                  acceptedTerms
                    ? 'border-[#C85382] bg-[#C85382] text-white'
                    : 'border-[#CBC0C7] bg-white'
                }`}
              >
                {acceptedTerms && <Check size={12.5} strokeWidth={3.2} />}
              </button>
              <span className="text-[12.5px] font-medium text-[#3B2E3B]">
                Aceito os{' '}
                <button
                  type="button"
                  onClick={() => setShowTermsModal(true)}
                  className="font-semibold text-[#C85382] underline-offset-2 hover:underline"
                >
                  Termos de Uso e Política de Privacidade
                </button>
              </span>
            </div>
          ) : (
            <div className="-mt-1 flex justify-end">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleResetPassword()}
                className="text-[12.5px] font-semibold text-[#C85382] transition-opacity hover:opacity-80 disabled:opacity-50"
              >
                {showResetBox ? 'Enviar link de recuperação' : 'Esqueceu a senha?'}
              </button>
            </div>
          )}

          {errorMsg && (
            <p
              role="alert"
              className="rounded-[12px] border border-[#F3C8D4] bg-[#FFF1F5] px-3.5 py-2.5 text-[12.5px] font-semibold leading-[1.4] text-[#A8385C]"
            >
              {errorMsg}
            </p>
          )}

          {infoMsg && (
            <p
              role="status"
              className="rounded-[12px] border border-[#CBEAD6] bg-[#EFFAF3] px-3.5 py-2.5 text-[12.5px] font-semibold leading-[1.4] text-[#2B6E46]"
            >
              {infoMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={isBusy}
            className="mt-1 flex h-[48px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#D05482] text-[15.5px] font-bold text-white shadow-[0_8px_20px_rgba(208,84,130,0.28)] transition-all hover:bg-[#BE4673] active:scale-[0.985] disabled:opacity-70"
          >
            {submitting && <Loader2 size={18} className="animate-spin" />}
            <span>{isSignup ? 'Criar conta' : 'Entrar'}</span>
          </button>
        </form>

        {/* Mode toggle footer */}
        <p className="mt-6 text-center text-[13.5px] font-medium text-[#5A4C5A]">
          {isSignup ? 'Já tem uma conta? ' : 'Não tem uma conta? '}
          <button
            type="button"
            disabled={isBusy}
            onClick={() => switchMode(isSignup ? 'login' : 'signup')}
            className="font-bold text-[#C85382] transition-opacity hover:opacity-80 disabled:opacity-50"
          >
            {isSignup ? 'Entrar' : 'Cadastre-se'}
          </button>
        </p>
      </div>

      {/* Terms & Privacy modal */}
      {showTermsModal && (
        <div
          className="daybb-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-[#2B1726]/35 backdrop-blur-sm sm:items-center"
          onClick={() => setShowTermsModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="daybb-pop w-full max-w-[410px] rounded-t-[26px] bg-[#FFF8FC] p-6 shadow-[0_-12px_40px_rgba(36,23,36,0.18)] sm:rounded-[26px]"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-extrabold text-[#241724]">
                Termos &amp; Privacidade
              </h2>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                aria-label="Fechar"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#5A4858] shadow-sm"
              >
                <X size={16} />
              </button>
            </div>
            <div className="mt-3 space-y-2.5 text-[13px] leading-[1.55] text-[#5F505F]">
              <p>
                Sua conta no DAYBB é usada apenas para salvar sua experiência com a Ivi, suas
                preferências e lembrar se você já concluiu a apresentação inicial.
              </p>
              <p>
                Não vendemos seus dados e você pode sair da conta ou redefinir suas preferências a
                qualquer momento pelo painel de perfil.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setAcceptedTerms(true);
                setShowTermsModal(false);
              }}
              className="mt-5 h-[46px] w-full rounded-[14px] bg-[#D05482] text-[14.5px] font-bold text-white shadow-[0_6px_18px_rgba(208,84,130,0.25)] active:scale-[0.985]"
            >
              Entendi e aceito
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
