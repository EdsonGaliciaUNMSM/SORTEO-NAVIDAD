import { EyeOff, Gift, Loader2, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { RevealedMatch } from '../lib/roomService.ts';
import type { Participant } from '../shared/participants.ts';

interface RevealScreenProps {
  participant: Participant;
  match: RevealedMatch;
  isBusy: boolean;
  errorMessage: string | null;
  onHideAndComplete: () => Promise<void>;
}

export function RevealScreen({
  participant,
  match,
  isBusy,
  errorMessage,
  onHideAndComplete,
}: RevealScreenProps) {
  const [unwrapped, setUnwrapped] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setUnwrapped(true), 650);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col px-4 py-6 pb-28 sm:px-6 sm:py-10">
      <div className="rounded-3xl border border-[#D4AF37]/30 bg-[#0D2218] p-6 text-center sm:p-10">
        <p className="text-xs font-medium text-[#E8C766]">
          Turno privado de {participant.name} · {participant.houseName}
        </p>

        {/* Animated Gift Unwrapping */}
        <div className="mt-6 flex flex-col items-center justify-center">
          <motion.div
            initial={{ scale: 0.9, opacity: 0.6 }}
            animate={
              unwrapped
                ? { scale: 1, opacity: 1, y: 0 }
                : { scale: [0.95, 1.05, 0.98], rotate: [0, -3, 3, 0] }
            }
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="relative flex h-24 w-24 items-center justify-center rounded-3xl border border-[#D4AF37]/40 bg-gradient-to-br from-[#163B2A] to-[#081911] shadow-xl shadow-[#D4AF37]/10"
          >
            <Gift className="h-11 w-11 text-[#F3D26A]" aria-hidden="true" />
          </motion.div>

          {!unwrapped ? (
            <p className="mt-6 font-display text-2xl font-semibold text-[#F8F5EE]">
              Abriendo tu regalo...
            </p>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="mt-6 w-full"
            >
              <p className="text-sm font-medium text-[#C9D3CD]">Tu Amigo Secreto es:</p>

              <div className="mt-4 rounded-2xl border border-[#D4AF37]/35 bg-[#06140E] px-6 py-8">
                <h1 className="font-display text-4xl font-bold tracking-tight text-[#F3D26A] sm:text-6xl">
                  {match.recipientName}
                </h1>
                <p className="mt-2 text-sm font-medium text-[#D7E0DA]">{match.recipientHouse}</p>
              </div>

              <div className="mt-5 flex items-center justify-center gap-2 text-sm font-semibold text-[#E8C766]">
                <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>¡Tu misión es mantenerlo en secreto!</span>
              </div>
            </motion.div>
          )}
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-[#B91C1C]/50 bg-[#B91C1C]/15 px-4 py-3 text-xs text-[#FECACA]"
          >
            {errorMessage}
          </div>
        )}

        <div className="mt-8">
          <button
            type="button"
            disabled={isBusy || !unwrapped}
            onClick={onHideAndComplete}
            className="flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#B91C1C] px-6 py-4 text-sm font-bold tracking-wide text-[#F8F5EE] shadow-lg shadow-[#B91C1C]/25 transition-transform hover:bg-[#DC2626] active:scale-[0.98] disabled:opacity-50"
          >
            {isBusy ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                Ocultando...
              </>
            ) : (
              <>
                <EyeOff className="h-5 w-5" aria-hidden="true" />
                YA LO VI - OCULTAR
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
