// Bygger Express-appen och Socket.io-servern. Hålls skild från index.ts
// så att testerna kan starta en server med egna beroenden.
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import { Server } from 'socket.io';
import type { Ack, ClientToServerEvents, JoinResult, LeaderboardEntry, ServerToClientEvents } from '@quiz/shared';
import { toPublicState, type Room } from './game.ts';
import { RoomManager, type RoomDeps } from './rooms.ts';

export interface AppDeps extends Omit<RoomDeps, 'onChange'> {
  getLeaderboard: (limit: number) => Promise<LeaderboardEntry[]>;
}

export function createApp(deps: AppDeps) {
  const app = express();
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          'font-src': ["'self'", 'https://fonts.gstatic.com'],
          // Socket.io ansluter till samma adress. Äldre Safari räknar inte wss som 'self'.
          'connect-src': ["'self'", 'ws:', 'wss:'],
        },
      },
    })
  );
  const httpServer = createServer(app);
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    // Meddelandena är små. Upptäck en tappad mobil inom cirka 15 sekunder.
    maxHttpBufferSize: 10_000,
    pingInterval: 10_000,
    pingTimeout: 5000,
  });
  const now = deps.now ?? Date.now;

  // Varje rum är ett Socket.io-"room" med samma namn som koden.
  // Alla i rummet får det nya tillståndet när något ändras.
  const broadcast = (room: Room) => {
    io.to(room.code).emit('room:state', toPublicState(room, now()));
  };
  const rooms = new RoomManager({ ...deps, onChange: broadcast });

  // ---------- REST ----------

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.roomCount });
  });

  app.get('/api/categories', async (_req, res, next) => {
    try {
      res.json(await deps.categories());
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/leaderboard', async (req, res, next) => {
    try {
      const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
      res.json(await deps.getLeaderboard(limit));
    } catch (err) {
      next(err);
    }
  });

  // I produktion serverar samma server även den byggda React-appen.
  const clientDist = fileURLToPath(new URL('../../client/dist', import.meta.url));
  if (existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get(/^\/(?!api|socket\.io).*/, (_req, res) => res.sendFile(`${clientDist}/index.html`));
  }

  // ---------- Socket.io ----------

  // Vilken anslutning som just nu styr varje spelare. Spelarens id är skilt från
  // anslutningens, så att en ny anslutning kan ta över samma plats efter ett avbrott.
  const activeSocket = new Map<string, string>();

  io.on('connection', (socket) => {
    let playerId: string | null = null;

    const enter = (res: Ack<JoinResult>) => {
      if (!res.ok) return;
      playerId = res.data.playerId;
      const previous = activeSocket.get(playerId);
      activeSocket.set(playerId, socket.id);
      // Samma plats öppen i två flikar: den senaste gäller.
      if (previous && previous !== socket.id) io.sockets.sockets.get(previous)?.disconnect(true);
      for (const r of socket.rooms) if (r !== socket.id) socket.leave(r);
      socket.join(res.data.code);
      const room = rooms.get(res.data.code);
      if (room) socket.emit('room:state', toPublicState(room, now()));
    };

    const exit = () => {
      if (!playerId) return;
      rooms.leave(playerId);
      activeSocket.delete(playerId);
      playerId = null;
      for (const r of socket.rooms) if (r !== socket.id) socket.leave(r);
    };

    // Högst 20 försök per 10 sekunder att skapa eller gå med i rum, så att koder inte kan gissas i stor skala.
    let attempts = 0;
    let windowStart = 0;
    const tooMany = () => {
      if (now() - windowStart > 10_000) {
        windowStart = now();
        attempts = 0;
      }
      return ++attempts > 20;
    };
    const busy = { ok: false as const, error: 'För många försök. Vänta några sekunder.' };

    socket.on('room:create', (data, ack) => {
      if (tooMany()) return ack?.(busy);
      const id = randomUUID();
      const res = rooms.create(id, data?.name);
      if (res.ok) exit();
      enter(res);
      ack?.(res);
    });

    socket.on('room:join', (data, ack) => {
      if (tooMany()) return ack?.(busy);
      // Rummets andra spelare får veta det av rooms.join; den nya får tillståndet av enter.
      const id = randomUUID();
      const res = rooms.join(id, data?.code, data?.name);
      if (res.ok) exit();
      enter(res);
      ack?.(res);
    });

    socket.on('room:rejoin', (data, ack) => {
      if (tooMany()) return ack?.(busy);
      const res = rooms.rejoin(data?.code, data?.token);
      enter(res);
      ack?.(res);
    });

    socket.on('room:leave', exit);

    const me = () => playerId ?? '';
    socket.on('game:settings', async (settings, ack) => ack?.(await rooms.updateSettings(me(), settings)));
    socket.on('game:start', async (ack) => ack?.(await rooms.start(me())));
    socket.on('game:answer', (data) => rooms.answer(me(), data?.questionIndex, data?.option));
    socket.on('game:playAgain', (ack) => ack?.(rooms.playAgain(me())));

    socket.on('disconnect', () => {
      // En äldre anslutning som ersatts ska inte koppla bort den nya.
      if (!playerId || activeSocket.get(playerId) !== socket.id) return;
      activeSocket.delete(playerId);
      rooms.disconnect(playerId);
    });
  });

  const close = async () => {
    rooms.dispose();
    io.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  };

  return { app, httpServer, io, rooms, close };
}
