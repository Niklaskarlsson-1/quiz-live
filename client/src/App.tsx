import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { GameProvider, useGame } from './lib/GameContext.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { LeaderboardPage } from './pages/LeaderboardPage.tsx';
import { RoomPage } from './pages/RoomPage.tsx';


export default function App() {
  return (
    <GameProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/room/:code" element={<RoomPage />} />
            <Route path="/topplista" element={<LeaderboardPage />} />
            <Route path="*" element={<HomePage />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </GameProvider>
  );
}

function Layout({ children }: { children: React.ReactNode }) {
  const { connected, room } = useGame();
  return (
    <div className="shell">
      <header className="topbar">
        <Link to="/" className="logo">
          Quiz Live
        </Link>
        <nav>
          <Link to="/topplista">Topplista</Link>
          <span className={`conn ${connected ? 'on' : 'off'}`} title={connected ? 'Ansluten' : 'Inte ansluten'}>
            {connected ? 'Ansluten' : 'Ansluter…'}
          </span>
        </nav>
      </header>
      {!connected && room && (
        <p className="reconnect" role="status">
          Tappade kontakten. Du har kvar din plats och ansluts igen automatiskt.
        </p>
      )}
      <main className="main">{children}</main>
    </div>
  );
}
