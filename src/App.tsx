import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { Loader2, WifiOff } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AmbientBackdrop } from './components/AmbientBackdrop.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { FinalScreen } from './components/FinalScreen.tsx';
import { HouseSelectionScreen } from './components/HouseSelectionScreen.tsx';
import { RevealScreen } from './components/RevealScreen.tsx';
import { TopBar } from './components/TopBar.tsx';
import { TurnScreen } from './components/TurnScreen.tsx';
import { WaitingRoomScreen } from './components/WaitingRoomScreen.tsx';
import { WelcomeScreen } from './components/WelcomeScreen.tsx';
import { festiveChimes } from './lib/chimes.ts';
import {
  AnonymousDisabledError,
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInAsHouseDevice,
  signInWithGoogleFallback,
  testConnection,
} from './lib/firebase.ts';
import {
  claimHouse,
  completeServerTurn,
  createRoom,
  getMyHouseInRoom,
  getMyKalushaSlot,
  lookupRoomByCode,
  normalizeAccessCode,
  releaseHouse,
  revealServerAssignment,
  setHousePresence,
  startServerDraw,
  type RevealedMatch,
} from './lib/roomService.ts';
import { getParticipantById, type HouseId, type RoomDoc } from './shared/participants.ts';

function getInitialUrlParams(): { roomId: string; code: string } {
  if (typeof window === 'undefined') return { roomId: '', code: '' };
  const params = new URLSearchParams(window.location.search);
  return {
    roomId: params.get('room')?.trim() ?? '',
    code: normalizeAccessCode(params.get('code') ?? ''),
  };
}

function updateUrlParams(roomId: string, code: string) {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (roomId) {
    url.searchParams.set('room', roomId);
  } else {
    url.searchParams.delete('room');
  }
  if (code) {
    url.searchParams.set('code', code);
  } else {
    url.searchParams.delete('code');
  }
  window.history.replaceState({}, '', url.toString());
}

function SecretSantaApp() {
  const initialParams = getInitialUrlParams();
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authNeedsSetup, setAuthNeedsSetup] = useState(false);

  const [roomId, setRoomId] = useState<string>(initialParams.roomId);
  const [room, setRoom] = useState<RoomDoc | null>(null);
  const [roomLoading, setRoomLoading] = useState<boolean>(Boolean(initialParams.roomId));

  // Strictly ephemeral in-memory state — NEVER stored in localStorage/sessionStorage
  const [revealedMatch, setRevealedMatch] = useState<RevealedMatch | null>(null);

  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  // Startup connection validation & auth state subscription
  useEffect(() => {
    void testConnection();
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Track browser online/offline state
  useEffect(() => {
    function handleOnline() {
      setIsOnline(true);
    }
    function handleOffline() {
      setIsOnline(false);
    }
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Automatically authenticate anonymously if resuming an existing room link
  useEffect(() => {
    if (!authReady || user || !roomId) return;
    let cancelled = false;
    (async () => {
      try {
        await signInAsHouseDevice();
      } catch (err) {
        if (!cancelled && err instanceof AnonymousDisabledError) {
          setAuthNeedsSetup(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, roomId]);

  // Real-time room synchronization (only attached when auth is ready & user authenticated)
  useEffect(() => {
    if (!authReady || !user || !roomId) {
      setRoomLoading(false);
      return;
    }

    setRoomLoading(true);
    const roomPath = `rooms/${roomId}`;
    const unsubscribe = onSnapshot(
      doc(db, 'rooms', roomId),
      (snapshot) => {
        setRoomLoading(false);
        if (!snapshot.exists()) {
          setRoom(null);
          setErrorMessage('No encontramos esa sala. Verifica el código o crea una nueva.');
          setRoomId('');
          updateUrlParams('', '');
          return;
        }
        const data = snapshot.data() as RoomDoc;
        setRoom(data);
      },
      (error) => {
        setRoomLoading(false);
        handleFirestoreError(error, OperationType.GET, roomPath);
      },
    );

    return unsubscribe;
  }, [authReady, user, roomId]);

  // Sync house presence heartbeat cleanly
  const myHouse = room && user ? getMyHouseInRoom(room, user.uid) : null;
  const myKalushaSlot = room && user ? getMyKalushaSlot(room, user.uid) : null;
  useEffect(() => {
    if (!roomId || !myHouse || !room || !user || room.status === 'finished') return;
    void setHousePresence(roomId, myHouse, isOnline, user.uid, room);
  }, [roomId, myHouse, isOnline, room?.status, user?.uid]);

  // Clear ephemeral reveal if room advances or resets remotely
  useEffect(() => {
    if (!room || room.turnPhase !== 'revealed') {
      setRevealedMatch(null);
    }
  }, [room?.turnPhase, room?.currentTurnIndex]);

  const ensureAuthenticated = useCallback(async (): Promise<User> => {
    if (auth.currentUser) return auth.currentUser;
    try {
      const signedIn = await signInAsHouseDevice();
      setAuthNeedsSetup(false);
      return signedIn;
    } catch (error) {
      if (error instanceof AnonymousDisabledError) {
        setAuthNeedsSetup(true);
        throw new Error('Primero activa Anonymous Sign-In en Firebase Console o ingresa con Google.');
      }
      throw error;
    }
  }, []);

  async function handleEnterRoom(rawCode: string) {
    setErrorMessage(null);
    setIsBusy(true);
    try {
      const signedInUser = await ensureAuthenticated();
      const code = normalizeAccessCode(rawCode);

      if (code) {
        const found = await lookupRoomByCode(code);
        if (!found) {
          setErrorMessage('Código de sala no encontrado. Verifica con el organizador.');
          return;
        }
        festiveChimes.playJoin();
        setRoomId(found.roomId);
        updateUrlParams(found.roomId, found.accessCode);
      } else {
        const created = await createRoom(signedInUser.uid);
        festiveChimes.playJoin();
        setRoomId(created.roomId);
        updateUrlParams(created.roomId, created.accessCode);
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'No se pudo ingresar a la sala.');
    } finally {
      setIsBusy(false);
    }
  }

  async function handleRetryAnonymous() {
    setErrorMessage(null);
    setIsBusy(true);
    try {
      await signInAsHouseDevice();
      setAuthNeedsSetup(false);
    } catch (error) {
      if (error instanceof AnonymousDisabledError) {
        setAuthNeedsSetup(true);
        setErrorMessage('Anonymous aún aparece desactivado en Firebase Console.');
      } else {
        setErrorMessage('No se pudo conectar. Intenta de nuevo.');
      }
    } finally {
      setIsBusy(false);
    }
  }

  async function handleGoogleFallback() {
    setErrorMessage(null);
    setIsBusy(true);
    try {
      await signInWithGoogleFallback();
      setAuthNeedsSetup(false);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'No se pudo completar el acceso con Google.',
      );
    } finally {
      setIsBusy(false);
    }
  }

  async function handleSelectHouse(houseId: HouseId) {
    if (!room || !user || !roomId) return;
    setErrorMessage(null);
    setIsBusy(true);
    try {
      await claimHouse(roomId, houseId, user.uid, room);
      festiveChimes.playJoin();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'No se pudo seleccionar esta casa.',
      );
    } finally {
      setIsBusy(false);
    }
  }

  async function handleSwitchHouse() {
    if (!room || !myHouse || !user || !roomId || room.status !== 'waiting') return;
    setErrorMessage(null);
    setIsBusy(true);
    try {
      await releaseHouse(roomId, myHouse, user.uid, room);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'No se pudo cambiar de casa.');
    } finally {
      setIsBusy(false);
    }
  }

  async function handleStartDraw() {
    if (!roomId) return;
    setErrorMessage(null);
    setIsBusy(true);
    try {
      await startServerDraw(roomId);
      festiveChimes.playJoin();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'No se pudo iniciar el sorteo.',
      );
    } finally {
      setIsBusy(false);
    }
  }

  async function handleDiscover() {
    if (!room || !roomId) return;
    const activePid = room.turnOrder[room.currentTurnIndex];
    if (!activePid) return;
    setErrorMessage(null);
    setIsBusy(true);
    try {
      const result = await revealServerAssignment(roomId, activePid);
      setRevealedMatch(result);
      festiveChimes.playReveal();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'No se pudo revelar tu amigo secreto.',
      );
    } finally {
      setIsBusy(false);
    }
  }

  async function handleHideAndComplete() {
    if (!room || !roomId) return;
    const activePid = room.turnOrder[room.currentTurnIndex];
    if (!activePid) return;
    setErrorMessage(null);
    setIsBusy(true);
    // Wipe in-memory reveal immediately before awaiting network
    setRevealedMatch(null);
    festiveChimes.playHide();
    try {
      await completeServerTurn(roomId, activePid);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'No se pudo avanzar al siguiente turno.',
      );
    } finally {
      setIsBusy(false);
    }
  }

  function handleToggleMute() {
    const next = !muted;
    setMuted(next);
    festiveChimes.setMuted(next);
  }

  function handleResetToWelcome() {
    setRevealedMatch(null);
    setRoom(null);
    setRoomId('');
    setErrorMessage(null);
    updateUrlParams('', '');
  }

  const myHouseLabel =
    myHouse === 'casa1'
      ? 'Casa 1'
      : myHouse === 'kalusha'
        ? myKalushaSlot === 2
          ? 'Casa Kalusha (Cel. 2)'
          : 'Casa Kalusha'
        : null;
  const activeParticipant =
    room && room.status === 'active'
      ? getParticipantById(room.turnOrder[room.currentTurnIndex] ?? '')
      : undefined;

  return (
    <div className="relative flex min-h-screen flex-col bg-[#06140E] text-[#F8F5EE]">
      <AmbientBackdrop />
      <TopBar
        accessCode={room?.accessCode}
        myHouseLabel={myHouseLabel}
        muted={muted}
        onToggleMute={handleToggleMute}
      />

      {!isOnline && (
        <div
          role="status"
          className="relative z-20 flex items-center justify-center gap-2 border-b border-[#B91C1C]/40 bg-[#B91C1C]/20 px-4 py-2 text-xs font-medium text-[#FEE2E2]"
        >
          <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
          Sin conexión a internet. Reconectando automáticamente cuando vuelva la señal...
        </div>
      )}

      <main className="relative z-10 flex flex-1 flex-col justify-center">
        {!authReady || (roomId && roomLoading && !room) ? (
          <div className="flex flex-col items-center justify-center gap-3 p-12 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-[#D4AF37]" aria-hidden="true" />
            <p className="text-sm text-[#C9D3CD]">Conectando con la sala familiar...</p>
          </div>
        ) : !room || !user ? (
          <WelcomeScreen
            initialCode={initialParams.code}
            isLoading={isBusy}
            authNeedsSetup={authNeedsSetup}
            errorMessage={errorMessage}
            onEnterRoom={handleEnterRoom}
            onRetryAnonymous={handleRetryAnonymous}
            onGoogleFallback={handleGoogleFallback}
          />
        ) : !myHouse ? (
          <HouseSelectionScreen
            room={room}
            currentUid={user.uid}
            isBusy={isBusy}
            errorMessage={errorMessage}
            onSelectHouse={handleSelectHouse}
          />
        ) : room.status === 'waiting' ? (
          <WaitingRoomScreen
            roomId={roomId}
            room={room}
            myHouse={myHouse}
            myKalushaSlot={myKalushaSlot}
            isOrganizer={room.organizerUid === user.uid}
            isBusy={isBusy}
            errorMessage={errorMessage}
            onStartDraw={handleStartDraw}
            onSwitchHouse={handleSwitchHouse}
          />
        ) : room.status === 'finished' ? (
          <FinalScreen room={room} onStartNewRoom={handleResetToWelcome} />
        ) : revealedMatch && activeParticipant ? (
          <RevealScreen
            participant={activeParticipant}
            match={revealedMatch}
            isBusy={isBusy}
            errorMessage={errorMessage}
            onHideAndComplete={handleHideAndComplete}
          />
        ) : (
          <TurnScreen
            room={room}
            myHouse={myHouse}
            currentUid={user.uid}
            isBusy={isBusy}
            errorMessage={errorMessage}
            onDiscover={handleDiscover}
            onForceHideMidReveal={handleHideAndComplete}
          />
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SecretSantaApp />
    </ErrorBoundary>
  );
}
