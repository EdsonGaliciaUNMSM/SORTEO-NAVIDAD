import { Gift, KeyRound, Loader2, ShieldCheck, Sparkles, ExternalLink } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { FIREBASE_PROJECT_ID } from '../lib/firebase.ts';

interface WelcomeScreenProps {
  initialCode: string;
  isLoading: boolean;
  authNeedsSetup: boolean;
  errorMessage: string | null;
  onEnterRoom: (accessCode: string) => Promise<void>;
  onRetryAnonymous: () => Promise<void>;
  onGoogleFallback: () => Promise<void>;
}

export function WelcomeScreen({
  initialCode,
  isLoading,
  authNeedsSetup,
  errorMessage,
  onEnterRoom,
  onRetryAnonymous,
  onGoogleFallback,
}: WelcomeScreenProps) {
  const [accessCode, setAccessCode] = useState(initialCode);
  const [imgFailed, setImgFailed] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await onEnterRoom(accessCode);
  }

  const trimmedCode = accessCode.trim();
  const firebaseAuthConsoleUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/providers`;

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        {/* Visual Hero Card */}
        <div className="relative overflow-hidden rounded-3xl border border-[#D4AF37]/20 bg-[#0D2218] lg:col-span-7">
          {!imgFailed ? (
            <img
              src="/src/assets/images/welcome_christmas_hearth_1796578643558.jpg"
              alt="Regalos navideños bajo ramas de pino y luces doradas"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-64 w-full object-cover sm:h-80 lg:h-full lg:min-h-[440px]"
            />
          ) : (
            <div className="flex h-64 w-full flex-col items-center justify-center bg-gradient-to-br from-[#0E2B1E] via-[#06140E] to-[#1A1208] p-8 text-center sm:h-80 lg:h-full">
              <Gift className="h-16 w-16 text-[#D4AF37]" aria-hidden="true" />
              <p className="mt-4 font-display text-xl text-[#F8F5EE]">Navidad en Familia 2026</p>
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#06140E] via-[#06140E]/40 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8">
            <p className="text-xs font-medium tracking-wider text-[#E8C766]">
              Casa 1 · Casa Kalusha · 8 Participantes
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold leading-tight text-[#F8F5EE] sm:text-4xl lg:text-5xl">
              AMIGO SECRETO FAMILIAR 2026
            </h1>
          </div>
        </div>

        {/* Action Panel */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#D4AF37]/20 bg-[#0D2218] p-6 sm:p-8 lg:col-span-5">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#F8F5EE]">
              Bienvenidos al sorteo
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#C9D3CD]">
              Cada casa usará un solo celular compartido. El sorteo se ejecuta y protege en el
              servidor para que nadie pueda ver el amigo secreto de otra persona.
            </p>

            {authNeedsSetup ? (
              <div className="mt-6 rounded-2xl border border-[#D4AF37]/30 bg-[#081911] p-4 text-sm">
                <p className="font-semibold text-[#E8C766]">
                  Activa el inicio de sesión anónimo en Firebase
                </p>
                <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[#D7E0DA]">
                  <li>
                    Abre la consola de Authentication en Firebase.
                  </li>
                  <li>
                    En <strong className="text-[#F8F5EE]">Sign-in method</strong>, selecciona{' '}
                    <strong className="text-[#F8F5EE]">Anonymous</strong> y actívalo.
                  </li>
                  <li>Guarda los cambios y presiona Reintentar abajo.</li>
                </ol>
                <div className="mt-4 flex flex-col gap-2.5">
                  <a
                    href={firebaseAuthConsoleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/40 px-4 py-2.5 text-xs font-semibold text-[#E8C766] transition-colors hover:bg-[#D4AF37]/10"
                  >
                    Abrir Firebase Console
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={onRetryAnonymous}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#06140E] transition-transform active:scale-[0.98] disabled:opacity-60"
                  >
                    Reintentar acceso anónimo
                  </button>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={onGoogleFallback}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#F8F5EE]/15 px-4 py-2.5 text-xs font-medium text-[#F8F5EE] transition-colors hover:bg-white/5 disabled:opacity-60"
                  >
                    O ingresar ahora con Google
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                <div>
                  <label
                    htmlFor="room-code-input"
                    className="block text-xs font-medium text-[#C9D3CD]"
                  >
                    Código de sala (opcional si vas a crear la sala)
                  </label>
                  <div className="relative mt-2">
                    <KeyRound
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#D4AF37]/75"
                      aria-hidden="true"
                    />
                    <input
                      id="room-code-input"
                      type="text"
                      value={accessCode}
                      onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                      placeholder="Ej. NAVI-7K3M"
                      maxLength={20}
                      autoComplete="off"
                      spellCheck={false}
                      className="min-h-[48px] w-full rounded-xl border border-[#D4AF37]/25 bg-[#06140E] pl-10 pr-4 font-mono text-sm tracking-wider text-[#F8F5EE] placeholder:font-sans placeholder:tracking-normal placeholder:text-[#6B8075] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#B91C1C]/50 bg-[#B91C1C]/15 px-4 py-3 text-xs leading-relaxed text-[#FECACA]"
                  >
                    {errorMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#D4AF37] px-6 py-3.5 text-sm font-bold tracking-wide text-[#06140E] shadow-lg shadow-[#D4AF37]/15 transition-transform hover:bg-[#E2BE48] active:scale-[0.98] disabled:opacity-60 whitespace-nowrap"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                      Conectando...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-5 w-5" aria-hidden="true" />
                      {trimmedCode ? 'INGRESAR A SALA' : 'CREAR / INGRESAR A SALA'}
                    </>
                  )}
                </button>
              </form>
            )}
          </div>

          <div className="mt-6 flex items-start gap-2.5 border-t border-[#D4AF37]/15 pt-4 text-xs text-[#9FB1A7]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#D4AF37]" aria-hidden="true" />
            <span>
              {trimmedCode
                ? 'Se conectará este celular a la sala compartida con ese código.'
                : 'Deja el campo vacío para crear la sala y obtener el código para la otra casa.'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
