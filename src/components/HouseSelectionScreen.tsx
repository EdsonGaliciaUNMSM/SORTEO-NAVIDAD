import { CheckCircle2, Home, Lock, Loader2, Smartphone } from 'lucide-react';
import {
  CASA_1_PARTICIPANTS,
  getKalushaDeviceCount,
  isHouseMember,
  KALUSHA_PARTICIPANTS,
  type HouseId,
  type RoomDoc,
} from '../shared/participants.ts';

interface HouseSelectionScreenProps {
  room: RoomDoc;
  currentUid: string;
  isBusy: boolean;
  errorMessage: string | null;
  onSelectHouse: (houseId: HouseId) => Promise<void>;
}

export function HouseSelectionScreen({
  room,
  currentUid,
  isBusy,
  errorMessage,
  onSelectHouse,
}: HouseSelectionScreenProps) {
  const casa1TakenByOther = Boolean(room.casa1Uid && room.casa1Uid !== currentUid);
  const casa1IsMine = room.casa1Uid === currentUid;
  const casa1LockedByDraw = room.status !== 'waiting' && !casa1IsMine;

  const kalushaCount = getKalushaDeviceCount(room);
  const kalushaIsMine = isHouseMember(room, 'kalusha', currentUid);
  const kalushaFullByOthers = kalushaCount >= 2 && !kalushaIsMine;
  const kalushaSlotLabel =
    kalushaCount === 0
      ? '0 / 2 celulares · Disponible'
      : kalushaCount === 1
        ? kalushaIsMine
          ? 'Este celular (1 / 2)'
          : '1 / 2 celulares · Cupo disponible (Celular 2)'
        : kalushaIsMine
          ? 'Este celular (2 / 2)'
          : '2 / 2 celulares conectados';

  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="text-center">
        <p className="text-xs font-medium tracking-wider text-[#E8C766]">
          Sala {room.accessCode} · {room.status === 'active' ? 'Sorteo en curso' : 'Paso 2 de 2'}
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold text-[#F8F5EE] sm:text-4xl">
          Selecciona tu casa
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-[#C9D3CD]">
          Casa 1 usa 1 celular compartido. Casa Kalusha permite conectar hasta 2 celulares distintos
          en cualquier momento del sorteo.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mx-auto mt-5 max-w-2xl rounded-xl border border-[#B91C1C]/50 bg-[#B91C1C]/15 px-4 py-3 text-center text-xs text-[#FECACA]"
        >
          {errorMessage}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* CASA 1 */}
        <article className="flex flex-col justify-between rounded-3xl border border-[#D4AF37]/20 bg-[#0D2218] p-6 sm:p-7">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#D4AF37]/15 text-[#E8C766]">
                  <Home className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#F8F5EE]">CASA 1</h2>
                  <p className="text-xs text-[#A7B8AF]">
                    5 participantes ·{' '}
                    {casa1IsMine
                      ? 'Este celular'
                      : casa1TakenByOther
                        ? '1 / 1 celular ocupado'
                        : '0 / 1 celular · Disponible'}
                  </p>
                </div>
              </div>
              {casa1TakenByOther && (
                <Lock className="h-5 w-5 text-[#A7B8AF]" aria-label="Ocupada" />
              )}
              {casa1IsMine && (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" aria-label="Tu casa" />
              )}
            </div>

            <ul className="mt-6 divide-y divide-[#D4AF37]/10 border-t border-[#D4AF37]/10">
              {CASA_1_PARTICIPANTS.map((person) => (
                <li
                  key={person.id}
                  className="flex items-center justify-between py-2.5 text-sm font-medium text-[#F8F5EE]"
                >
                  <span>{person.name}</span>
                  <span className="text-xs text-[#9FB1A7]">Casa 1</span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            disabled={isBusy || casa1TakenByOther || casa1LockedByDraw}
            onClick={() => onSelectHouse('casa1')}
            className="mt-6 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#D4AF37] px-5 py-3 text-sm font-bold text-[#06140E] transition-transform hover:bg-[#E2BE48] active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-[#193327] disabled:text-[#7D9186] whitespace-nowrap"
          >
            {isBusy ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : casa1TakenByOther ? (
              'CASA 1 YA CONECTADA'
            ) : casa1LockedByDraw ? (
              'SORTEO YA INICIADO'
            ) : casa1IsMine ? (
              'CONTINUAR EN CASA 1'
            ) : (
              'INGRESAR COMO CASA 1'
            )}
          </button>
        </article>

        {/* CASA KALUSHA (Up to 2 devices) */}
        <article className="flex flex-col justify-between rounded-3xl border border-[#D4AF37]/20 bg-[#0D2218] p-6 sm:p-7">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#B91C1C]/20 text-[#FCA5A5]">
                  <Smartphone className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#F8F5EE]">CASA KALUSHA</h2>
                  <p className="text-xs text-[#A7B8AF]">
                    3 participantes · {kalushaSlotLabel}
                  </p>
                </div>
              </div>
              {kalushaFullByOthers && (
                <Lock className="h-5 w-5 text-[#A7B8AF]" aria-label="Completa" />
              )}
              {kalushaIsMine && (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" aria-label="Tu casa" />
              )}
            </div>

            <ul className="mt-6 divide-y divide-[#D4AF37]/10 border-t border-[#D4AF37]/10">
              {KALUSHA_PARTICIPANTS.map((person) => (
                <li
                  key={person.id}
                  className="flex items-center justify-between py-2.5 text-sm font-medium text-[#F8F5EE]"
                >
                  <span>{person.name}</span>
                  <span className="text-xs text-[#9FB1A7]">Casa Kalusha</span>
                </li>
              ))}
            </ul>
          </div>

          <button
            type="button"
            disabled={isBusy || kalushaFullByOthers}
            onClick={() => onSelectHouse('kalusha')}
            className="mt-6 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#D4AF37] px-5 py-3 text-sm font-bold text-[#06140E] transition-transform hover:bg-[#E2BE48] active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-[#193327] disabled:text-[#7D9186] whitespace-nowrap"
          >
            {isBusy ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            ) : kalushaFullByOthers ? (
              'CASA KALUSHA COMPLETA (2/2)'
            ) : kalushaIsMine ? (
              'CONTINUAR EN CASA KALUSHA'
            ) : kalushaCount === 1 ? (
              'INGRESAR A CASA KALUSHA (CELULAR 2)'
            ) : (
              'INGRESAR COMO CASA KALUSHA'
            )}
          </button>
        </article>
      </div>
    </section>
  );
}
