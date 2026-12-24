// Håller anslutningen till servern och rummets tillstånd, och delar dem
// med alla komponenter via React Context.
//
// Bryts anslutningen behåller spelaren sin plats: Socket.io ansluter igen av sig självt,
// och då skickas den hemliga nyckeln som sparats i fliken. Det fungerar även om sidan laddas om.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { Ack, ClientToServerEvents, GameSettings, JoinResult, RoomState, ServerToClientEvents } from '@quiz/shared';

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export interface GameApi {
  connected: boolean;
  /** Den här spelarens id i rummet. */
  myId: string | null;
  room: RoomState | null;
  /** Svaret man har valt på aktuell fråga. */
  myAnswer: number | null;
  /** Visas när servern har stängt rummet eller anslutningen bröts. */
  notice: string | null;
  createRoom: (name: string) => Promise<Ack<JoinResult>>;
  joinRoom: (code: string, name: string) => Promise<Ack<JoinResult>>;
  leaveRoom: () => void;
  updateSettings: (settings: Partial<GameSettings>) => Promise<Ack<null>>;
  startGame: () => Promise<Ack<null>>;
  answer: (option: number) => void;
  playAgain: () => Promise<Ack<null>>;
  clearNotice: () => void;
}

const SEAT_KEY = 'quiz:plats';

interface Seat {
  code: string;
  token: string;
}

function loadSeat(): Seat | null {
  try {
    return JSON.parse(sessionStorage.getItem(SEAT_KEY) ?? 'null') as Seat | null;
  } catch {
    return null;
  }
}

function saveSeat(seat: Seat | null) {
  try {
    if (seat) sessionStorage.setItem(SEAT_KEY, JSON.stringify(seat));
    else sessionStorage.removeItem(SEAT_KEY);
  } catch {
    // Lagringen är avstängd. Spelet fungerar, men man kan inte komma tillbaka efter ett avbrott.
  }
}

const GameContext = createContext<GameApi | null>(null);

// Socket.io:s ack-callbacks görs om till promises, med timeout om servern inte svarar.
const TIMEOUT = 'Servern svarade inte. Försök igen.';

function request<T>(send: (ack: (res: Ack<T>) => void) => void): Promise<Ack<T>> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ ok: false, error: TIMEOUT }), 5000);
    send((res) => {
      clearTimeout(timer);
      resolve(res);
    });
  });
}

export function GameProvider({ children, socket: injected }: { children: ReactNode; socket?: GameSocket }) {
  const [socket] = useState<GameSocket>(() => injected ?? io({ autoConnect: true }));
  const [connected, setConnected] = useState(socket.connected);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [myId, setMyId] = useState<string | null>(null);
  const [answer, setAnswer] = useState<{ questionIndex: number; option: number } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const onConnect = async () => {
      const seat = loadSeat();
      if (seat) {
        const res = await request<JoinResult>((ack) => socket.emit('room:rejoin', seat, ack));
        if (res.ok) {
          setMyId(res.data.playerId);
          setAnswer(res.data.answer);
        } else if (res.error !== TIMEOUT) {
          saveSeat(null);
          setRoom(null);
          setNotice('Du hann inte tillbaka: rummet är stängt. Skapa ett nytt eller gå med i ett annat.');
        }
      }
      setConnected(true);
    };
    const onDisconnect = (reason: string) => {
      setConnected(false);
      // Servern kopplar bara från själv när samma plats har öppnats någon annanstans.
      if (reason === 'io server disconnect') {
        setRoom(null);
        setNotice('Spelet är öppet i en annan flik.');
      }
    };
    const onState = (state: RoomState) => setRoom(state);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:state', onState);
    // Anslutningen kan ha hunnit bli klar innan lyssnarna fanns.
    if (socket.connected) void onConnect();
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:state', onState);
    };
  }, [socket]);

  const takeSeat = useCallback((res: Ack<JoinResult>) => {
    if (res.ok) {
      saveSeat({ code: res.data.code, token: res.data.token });
      setMyId(res.data.playerId);
      setAnswer(null);
    }
    return res;
  }, []);

  const createRoom = useCallback(
    async (name: string) => takeSeat(await request<JoinResult>((ack) => socket.emit('room:create', { name }, ack))),
    [socket, takeSeat]
  );
  const joinRoom = useCallback(
    async (code: string, name: string) => takeSeat(await request<JoinResult>((ack) => socket.emit('room:join', { code, name }, ack))),
    [socket, takeSeat]
  );
  const leaveRoom = useCallback(() => {
    socket.emit('room:leave');
    saveSeat(null);
    setRoom(null);
  }, [socket]);
  const updateSettings = useCallback(
    (settings: Partial<GameSettings>) => request<null>((ack) => socket.emit('game:settings', settings, ack)),
    [socket]
  );
  const startGame = useCallback(() => request<null>((ack) => socket.emit('game:start', ack)), [socket]);
  const playAgain = useCallback(() => request<null>((ack) => socket.emit('game:playAgain', ack)), [socket]);

  const questionIndex = room?.question?.index ?? null;
  const answerFn = useCallback(
    (option: number) => {
      if (questionIndex === null) return;
      setAnswer({ questionIndex, option });
      socket.emit('game:answer', { questionIndex, option });
    },
    [socket, questionIndex]
  );

  const api = useMemo<GameApi>(
    () => ({
      connected,
      myId,
      room,
      // Svaret gäller bara frågan det gavs på.
      myAnswer: answer && answer.questionIndex === questionIndex ? answer.option : null,
      notice,
      createRoom,
      joinRoom,
      leaveRoom,
      updateSettings,
      startGame,
      answer: answerFn,
      playAgain,
      clearNotice: () => setNotice(null),
    }),
    [connected, myId, room, answer, questionIndex, notice, createRoom, joinRoom, leaveRoom, updateSettings, startGame, answerFn, playAgain]
  );

  return <GameContext.Provider value={api}>{children}</GameContext.Provider>;
}

export function useGame(): GameApi {
  const api = useContext(GameContext);
  if (!api) throw new Error('useGame måste användas inuti <GameProvider>');
  return api;
}

/** För tester: låter en komponent få ett påhittat GameApi. */
export const GameContextProvider = GameContext.Provider;
