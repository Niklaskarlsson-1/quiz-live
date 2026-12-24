import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { NAME_MAX_LENGTH } from '@quiz/shared';
import { CodeTiles } from '../components/CodeTiles.tsx';
import { useGame } from '../lib/GameContext.tsx';
import { loadName, saveName } from '../lib/helpers.ts';

export function HomePage() {
  const { createRoom, joinRoom, connected, notice, clearNotice } = useGame();
  const navigate = useNavigate();
  const [name, setName] = useState(loadName);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => ReturnType<typeof createRoom>) => {
    setError(null);
    clearNotice();
    if (!name.trim()) {
      setError('Skriv ditt namn först.');
      return;
    }
    setBusy(true);
    const res = await action();
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    saveName(name.trim());
    navigate(`/room/${res.data.code}`);
  };

  const onJoin = (e: FormEvent) => {
    e.preventDefault();
    if (code.trim().length !== 4) {
      setError('Rumskoden har fyra bokstäver.');
      return;
    }
    void run(() => joinRoom(code, name));
  };

  return (
    <section className="home">
      <div className="hero">
        <h1>Först rätt vinner.</h1>
        <p className="lead">2–8 spelare svarar på samma fråga samtidigt. Snabbt svar ger mer poäng.</p>
      </div>

      <div className="home-form">
        {notice && <p className="notice">{notice}</p>}

        <label className="field">
          <span>Ditt namn</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={NAME_MAX_LENGTH}
            placeholder="t.ex. Anna"
            autoComplete="nickname"
          />
        </label>

        <button className="btn primary big" disabled={busy || !connected} onClick={() => run(() => createRoom(name))}>
          Skapa rum
        </button>

        <form className="join" onSubmit={onJoin}>
          <label className="field">
            <span>Har du en rumskod?</span>
            {/* Ett enda fält ligger osynligt över brickorna, så att tangentbord, inklistring och skärmläsare fungerar som vanligt. */}
            <span className="code-field">
              <input
                className="code-input"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4))}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
              />
              <CodeTiles code={code} />
            </span>
          </label>
          <button className="btn big" type="submit" disabled={busy || !connected}>
            Gå med
          </button>
        </form>

        {error && <p className="error" role="alert">{error}</p>}
      </div>
    </section>
  );
}
