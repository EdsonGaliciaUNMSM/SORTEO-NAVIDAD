import confetti from 'canvas-confetti';
import { CheckCircle2, PartyPopper, RotateCcw, ShieldCheck } from 'lucide-react';
import { useEffect } from 'react';
import { festiveChimes } from '../lib/chimes.ts';
import { getParticipantById, PARTICIPANTS, type RoomDoc } from '../shared/participants.ts';

interface FinalScreenProps {
  room: RoomDoc;
  onStartNewRoom: () => void;
}

export function FinalScreen({ room, onStartNewRoom }: FinalScreenProps) {
  useEffect(() => {
    festiveChimes.playFinale();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const colors = ['#D4AF37', '#F3D26A', '#B91C1C', '#10B981', '#F8F5EE'];
    confetti({
      particleCount: 90,
      spread: 75,
      origin: { y: 0.6 },
      colors,
    });

    const timer = window.setTimeout(() => {
      confetti({
        particleCount: 60,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors,
      });
      confetti({
        particleCount: 60,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors,
      });
    }, 450);

    return () => window.clearTimeout(timer);
  }, []);

  const orderedParticipants =
    room.turnOrder.length === PARTICIPANTS.length
      ? room.turnOrder.map((id) => getParticipantById(id)!).filter(Boolean)
      : [...PARTICIPANTS];

  return (
    <section className="mx-auto w-full max-w-3xl px-4 py-8 pb-20 sm:px-6 sm:py-12">
      <div className="rounded-3xl border border-[#D4AF37]/30 bg-[#0D2218] p-6 text-center sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#D4AF37]/20 text-[#F3D26A]">
          <PartyPopper className="h-8 w-8" aria-hidden="true" />
        </div>

        <p className="mt-4 text-xs font-medium text-[#E8C766]">
          AMIGO SECRETO FAMILIAR 2026 · 8 de 8 completados
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-[#F8F5EE] sm:text-5xl">
          ¡EL SORTEO HA TERMINADO!
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#C9D3CD]">
          Todos los participantes ya conocen a su Amigo Secreto. Que tengan una hermosa reunión de
          Navidad 2026 en ambas casas.
        </p>

        <div className="mt-8 rounded-2xl border border-[#D4AF37]/15 bg-[#06140E]/70 p-4 sm:p-6 text-left">
          <div className="flex items-center justify-between border-b border-[#D4AF37]/15 pb-3">
            <h2 className="font-display text-lg font-semibold text-[#F8F5EE]">
              Participantes completados
            </h2>
            <span className="font-mono text-xs text-emerald-300 tabular-nums">8 / 8</span>
          </div>

          <ul className="mt-2 divide-y divide-[#D4AF37]/10">
            {orderedParticipants.map((person) => (
              <li key={person.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-semibold text-[#F8F5EE]">{person.name}</p>
                  <p className="text-xs text-[#9FB1A7]">{person.houseName}</p>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Completado</span>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-[#A7B8AF]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#D4AF37]" aria-hidden="true" />
          <span>Todas las asignaciones permanecen privadas y protegidas.</span>
        </div>

        <button
          type="button"
          onClick={onStartNewRoom}
          className="mt-7 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-[#D4AF37]/30 px-6 py-3 text-xs font-semibold text-[#E8C766] transition-colors hover:bg-[#D4AF37]/10"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Volver a la pantalla inicial
        </button>
      </div>
    </section>
  );
}
