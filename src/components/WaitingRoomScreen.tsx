import {
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  Play,
  Share2,
} from 'lucide-react';
import { useState } from 'react';
import {
  CASA_1_PARTICIPANTS,
  getKalushaDeviceCount,
  KALUSHA_PARTICIPANTS,
  type HouseId,
  type RoomDoc,
} from '../shared/participants.ts';

interface WaitingRoomScreenProps {
  roomId: string;
  room: RoomDoc;
  myHouse: HouseId;
  myKalushaSlot: 1 | 2 | null;
  isOrganizer: boolean;
  isBusy: boolean;
  errorMessage: string | null;
  onStartDraw: () => Promise<void>;
  onSwitchHouse: () => Promise<void>;
}

export function WaitingRoomScreen({
  roomId,
  room,
  myHouse,
  myKalushaSlot,
  isOrganizer,
  isBusy,
  errorMessage,
  onStartDraw,
  onSwitchHouse,
}: WaitingRoomScreenProps) {
  const [copiedLink, setCopiedLink] = useState(false);

  const casa1Connected = Boolean(room.casa1Uid);
  const kalushaCount = getKalushaDeviceCount(room);
  const kalushaConnected = kalushaCount > 0;
  const bothReady = casa1Connected && kalushaConnected;
  const readyCount = (casa1Connected ? 1 : 0) + (kalushaConnected ? 1 : 0);

  async function handleCopyInvite() {
    const shareUrl = `${window.location.origin}/?room=${encodeURIComponent(roomId)}&code=${encodeURIComponent(room.accessCode)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard unsupported
    }
  }

  return (
    <section className="mx-auto w-full max-w-5xl px-4 py-6 pb-28 sm:px-6 sm:py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#E8C766]">
            Sala de espera · {readyCount} de 2 casas listas
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#F8F5EE] sm:text-4xl">
            {room.name}
          </h1>
        </div>

        <button
          type="button"
          disabled={isBusy}
          onClick={onSwitchHouse}
          className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-xl border border-[#D4AF37]/25 px-3.5 py-2 text-xs font-medium text-[#E7DFCD] transition-colors hover:bg-[#0D2218] whitespace-nowrap"
        >
          <ArrowLeftRight className="h-4 w-4 text-[#D4AF37]" aria-hidden="true" />
          Cambiar de casa
        </button>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-[#B91C1C]/50 bg-[#B91C1C]/15 px-4 py-3 text-xs text-[#FECACA]"
        >
          {errorMessage}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left column: Readiness & Share Invite */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-3xl border border-[#D4AF37]/20 bg-[#0D2218] p-6">
            <p className="text-xs font-medium text-[#A7B8AF]">Código para compartir</p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <span className="font-mono text-2xl font-semibold tracking-widest text-[#F3D26A] tabular-nums">
                {room.accessCode}
              </span>
              <button
                type="button"
                onClick={handleCopyInvite}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D4AF37]/30 bg-[#06140E] px-3.5 py-2 text-xs font-semibold text-[#F8F5EE] transition-colors hover:bg-[#133022] whitespace-nowrap"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    Enlace copiado
                  </>
                ) : (
                  <>
                    <Share2 className="h-4 w-4 text-[#D4AF37]" aria-hidden="true" />
                    Copiar enlace
                  </>
                )}
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#9FB1A7]">
              Comparte este código o enlace con Casa Kalusha (acepta hasta 2 celulares distintos en
              cualquier momento).
            </p>
          </div>

          <div className="rounded-3xl border border-[#D4AF37]/20 bg-[#0D2218] p-6">
            <h2 className="font-display text-xl font-semibold text-[#F8F5EE]">
              Estado de las dos casas
            </h2>

            <div className="mt-4 divide-y divide-[#D4AF37]/10">
              <div className="flex items-center justify-between py-3.5">
                <div>
                  <p className="text-sm font-semibold text-[#F8F5EE]">
                    Casa 1 {myHouse === 'casa1' && '(Este celular)'}
                  </p>
                  <p className="text-xs text-[#A7B8AF]">5 participantes · 1 celular</p>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium">
                  {casa1Connected ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                      <span className="text-emerald-300">
                        {room.casa1Online ? 'Conectada' : 'Registrada'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Clock className="h-4 w-4 text-[#D4AF37]" aria-hidden="true" />
                      <span className="text-[#E8C766]">Esperando</span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between py-3.5">
                <div>
                  <p className="text-sm font-semibold text-[#F8F5EE]">
                    Casa Kalusha{' '}
                    {myHouse === 'kalusha' && myKalushaSlot
                      ? `(Este celular · #${myKalushaSlot})`
                      : ''}
                  </p>
                  <p className="text-xs text-[#A7B8AF]">
                    3 participantes · {kalushaCount} de 2 celulares
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium">
                  {kalushaConnected ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                      <span className="text-emerald-300">
                        {kalushaCount === 2 ? '2/2 Conectados' : '1/2 Listo'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Clock className="h-4 w-4 text-[#D4AF37]" aria-hidden="true" />
                      <span className="text-[#E8C766]">Esperando</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 border-t border-[#D4AF37]/15 pt-4">
              {isOrganizer ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={!bothReady || isBusy}
                    onClick={onStartDraw}
                    className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#D4AF37] px-6 py-3.5 text-sm font-bold tracking-wide text-[#06140E] shadow-lg shadow-[#D4AF37]/15 transition-transform hover:bg-[#E2BE48] active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-[#193327] disabled:text-[#7D9186] whitespace-nowrap"
                  >
                    {isBusy ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                        Generando sorteo seguro...
                      </>
                    ) : (
                      <>
                        <Play className="h-5 w-5" aria-hidden="true" />
                        INICIAR SORTEO
                      </>
                    )}
                  </button>
                  <p className="text-center text-xs text-[#A7B8AF]">
                    {bothReady
                      ? 'Listo para iniciar. El 2.º celular de Casa Kalusha puede unirse ahora o durante el sorteo.'
                      : 'Necesitas al menos 1 celular conectado en Casa 1 y 1 en Casa Kalusha para iniciar.'}
                  </p>
                </div>
              ) : (
                <div className="flex items-center gap-3 rounded-2xl border border-[#D4AF37]/15 bg-[#06140E]/60 p-4 text-xs leading-relaxed text-[#C9D3CD]">
                  <Copy className="h-4 w-4 shrink-0 text-[#D4AF37]" aria-hidden="true" />
                  <span>
                    {bothReady
                      ? 'Ambas casas están listas. Esperando a que el organizador inicie el sorteo...'
                      : 'Esperando a que ambas casas tengan al menos un celular conectado.'}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right column: All 8 Participants Roster */}
        <div className="rounded-3xl border border-[#D4AF37]/20 bg-[#0D2218] p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-[#F8F5EE]">
              Los 8 participantes del sorteo
            </h2>
            <span className="font-mono text-xs text-[#E8C766] tabular-nums">8 / 8</span>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#E8C766]">CASA 1 (5)</p>
              <ul className="mt-3 divide-y divide-[#D4AF37]/10 border-t border-[#D4AF37]/10">
                {CASA_1_PARTICIPANTS.map((person) => (
                  <li
                    key={person.id}
                    className="flex items-center justify-between py-3 text-sm font-medium text-[#F8F5EE]"
                  >
                    <span>{person.name}</span>
                    <span className="text-xs text-[#9FB1A7]">
                      {casa1Connected ? 'Listo' : 'Pendiente'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold tracking-wide text-[#FCA5A5]">
                CASA KALUSHA (3)
              </p>
              <ul className="mt-3 divide-y divide-[#D4AF37]/10 border-t border-[#D4AF37]/10">
                {KALUSHA_PARTICIPANTS.map((person) => (
                  <li
                    key={person.id}
                    className="flex items-center justify-between py-3 text-sm font-medium text-[#F8F5EE]"
                  >
                    <span>{person.name}</span>
                    <span className="text-xs text-[#9FB1A7]">
                      {kalushaConnected ? 'Listo' : 'Pendiente'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
