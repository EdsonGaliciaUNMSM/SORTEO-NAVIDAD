import { CheckCircle2, Clock, EyeOff, Gift, Loader2, Lock } from 'lucide-react';
import { useState } from 'react';
import {
  getParticipantById,
  PARTICIPANTS,
  type HouseId,
  type RoomDoc,
} from '../shared/participants.ts';

interface TurnScreenProps {
  room: RoomDoc;
  myHouse: HouseId;
  currentUid: string;
  isBusy: boolean;
  errorMessage: string | null;
  onDiscover: () => Promise<void>;
  onForceHideMidReveal: () => Promise<void>;
}

export function TurnScreen({
  room,
  myHouse,
  currentUid,
  isBusy,
  errorMessage,
  onDiscover,
  onForceHideMidReveal,
}: TurnScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const activeId = room.turnOrder[room.currentTurnIndex];
  const activeParticipant = activeId ? getParticipantById(activeId) : undefined;
  const nextId = room.turnOrder[room.currentTurnIndex + 1];
  const nextParticipant = nextId ? getParticipantById(nextId) : undefined;

  if (!activeParticipant) {
    return null;
  }

  const isMyHouseTurn = activeParticipant.houseId === myHouse;
  const isRevealedElsewhere =
    room.turnPhase === 'revealed' && room.activeRevealUid !== '' && room.activeRevealUid !== currentUid;
  const isRevealedHereAfterRefresh =
    room.turnPhase === 'revealed' && room.activeRevealUid === currentUid;

  const remainingCount = PARTICIPANTS.length - room.completedIds.length;
  const completedSet = new Set(room.completedIds);

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-6 pb-28 sm:px-6 sm:py-8">
      {/* Unboxed Turn Telemetry Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#C9D3CD]">
        <span className="font-mono tabular-nums text-[#E8C766]">
          Turno {room.currentTurnIndex + 1} de {room.turnOrder.length} · Faltan {remainingCount}
        </span>
        <span>
          Siguiente:{' '}
          <strong className="font-semibold text-[#F8F5EE]">
            {nextParticipant ? `${nextParticipant.name} (${nextParticipant.houseName})` : 'Cierre del sorteo'}
          </strong>
        </span>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-[#B91C1C]/50 bg-[#B91C1C]/15 px-4 py-3 text-xs text-[#FECACA]"
        >
          {errorMessage}
        </div>
      )}

      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Primary Active Turn Stage */}
        <div className="flex flex-col justify-between rounded-3xl border border-[#D4AF37]/25 bg-[#0D2218] p-6 sm:p-8 lg:col-span-7">
          {isRevealedElsewhere ? (
            <div className="my-auto py-8 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#D4AF37]/30 bg-[#06140E] text-[#E8C766]">
                <EyeOff className="h-8 w-8" aria-hidden="true" />
              </div>
              <h1 className="mt-6 font-display text-2xl font-bold text-[#F8F5EE] sm:text-3xl">
                Un participante está descubriendo su amigo secreto
              </h1>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#C9D3CD]">
                Por seguridad, esta pantalla permanece en privado hasta que termine y presione
                ocultar.
              </p>
            </div>
          ) : isRevealedHereAfterRefresh ? (
            <div className="my-auto py-6 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#D4AF37]/30 bg-[#06140E] text-[#E8C766]">
                <Lock className="h-8 w-8" aria-hidden="true" />
              </div>
              <h1 className="mt-5 font-display text-2xl font-bold text-[#F8F5EE] sm:text-3xl">
                Turno de {activeParticipant.name} ya revelado
              </h1>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#C9D3CD]">
                Este resultado ya fue visto una vez y no puede mostrarse de nuevo. Presiona el botón
                para ocultarlo y habilitar al siguiente participante.
              </p>
              <button
                type="button"
                disabled={isBusy}
                onClick={onForceHideMidReveal}
                className="mt-8 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#D4AF37] px-6 py-3.5 text-sm font-bold text-[#06140E] transition-transform active:scale-[0.98] disabled:opacity-60"
              >
                {isBusy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : null}
                YA LO VI - OCULTAR
              </button>
            </div>
          ) : isMyHouseTurn ? (
            <div className="flex h-full flex-col justify-between">
              <div>
                <p className="text-xs font-semibold tracking-wide text-[#E8C766]">
                  Turno en {activeParticipant.houseName}
                </p>
                <h1 className="mt-1 font-display text-4xl font-bold text-[#F8F5EE] sm:text-5xl">
                  {activeParticipant.name}
                </h1>

                <div className="mt-4 rounded-2xl border border-[#B91C1C]/45 bg-[#B91C1C]/15 px-4 py-3.5 text-sm text-[#FEE2E2]">
                  <p className="font-semibold">¡Todos cierren los ojos! 🤫</p>
                  <p className="mt-1 text-xs text-[#FECACA]">
                    Entrega el celular únicamente a {activeParticipant.name} antes de presionar el
                    botón.
                  </p>
                </div>

                <div className="mt-6 flex justify-center">
                  <div className="relative h-52 w-52 overflow-hidden rounded-3xl border border-[#D4AF37]/25 bg-[#06140E] sm:h-60 sm:w-60">
                    {!imgFailed ? (
                      <img
                        src="/src/assets/images/sealed_gift_box_1796578643983.jpg"
                        alt="Regalo cerrado esperando ser descubierto"
                        referrerPolicy="no-referrer"
                        onError={() => setImgFailed(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#0E2B1E] to-[#06140E] p-6">
                        <Gift className="h-14 w-14 text-[#D4AF37]" aria-hidden="true" />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={onDiscover}
                  className="flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#D4AF37] px-6 py-4 text-sm font-bold tracking-wide text-[#06140E] shadow-lg shadow-[#D4AF37]/20 transition-transform hover:bg-[#E2BE48] active:scale-[0.98] disabled:opacity-60"
                >
                  {isBusy ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                      Abriendo regalo...
                    </>
                  ) : (
                    <>
                      <Gift className="h-5 w-5" aria-hidden="true" />
                      DESCUBRIR MI AMIGO SECRETO
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="my-auto py-8 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#D4AF37]/25 bg-[#06140E] text-[#D4AF37]">
                <Clock className="h-8 w-8" aria-hidden="true" />
              </div>
              <p className="mt-5 text-xs font-medium text-[#E8C766]">
                Turno en {activeParticipant.houseName}
              </p>
              <h1 className="mt-1 font-display text-3xl font-bold text-[#F8F5EE] sm:text-4xl">
                Turno de {activeParticipant.name}
              </h1>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#C9D3CD]">
                Este turno corresponde al celular de {activeParticipant.houseName}. Esperando a que{' '}
                {activeParticipant.name} descubra su amigo secreto...
              </p>
            </div>
          )}
        </div>

        {/* Live 8-Participant Order & Progress */}
        <aside className="rounded-3xl border border-[#D4AF37]/20 bg-[#0D2218] p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-[#F8F5EE]">Orden de turnos</h2>
            <span className="font-mono text-xs text-[#E8C766] tabular-nums">
              {room.completedIds.length} / {room.turnOrder.length}
            </span>
          </div>

          <ol className="mt-4 divide-y divide-[#D4AF37]/10">
            {room.turnOrder.map((pid, index) => {
              const p = getParticipantById(pid);
              if (!p) return null;
              const isCompleted = completedSet.has(pid);
              const isCurrent = index === room.currentTurnIndex;

              return (
                <li
                  key={pid}
                  className={`flex items-center justify-between py-3 ${
                    isCurrent ? 'text-[#F8F5EE]' : isCompleted ? 'text-[#8EA197]' : 'text-[#C9D3CD]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs tabular-nums text-[#D4AF37]/80">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <p className={`truncate text-sm ${isCurrent ? 'font-bold text-[#F3D26A]' : 'font-medium'}`}>
                        {p.name}
                      </p>
                      <p className="text-xs text-[#8EA197]">{p.houseName}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs shrink-0">
                    {isCompleted ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                        <span className="text-emerald-300">Listo</span>
                      </>
                    ) : isCurrent ? (
                      <span className="font-semibold text-[#E8C766]">En turno</span>
                    ) : index === room.currentTurnIndex + 1 ? (
                      <span className="text-[#E7DFCD]">Sigue</span>
                    ) : (
                      <span className="text-[#7D9186]">Pendiente</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
    </section>
  );
}
