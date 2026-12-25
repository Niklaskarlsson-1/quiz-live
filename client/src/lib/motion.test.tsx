import { screen } from '@testing-library/react';
import { gsap } from 'gsap';
import { describe, expect, it, vi } from 'vitest';
import { Finished } from '../components/Finished.tsx';
import { QuestionView } from '../components/QuestionView.tsx';
import { fakeGame, player, renderWithGame, roomState } from '../test/fakeGame.tsx';
import { orderBefore } from './motion.ts';

const players = [
  player({ id: 'me', name: 'Anna', score: 1700, isHost: true }),
  player({ id: 'p2', name: 'Bo', score: 1500 }),
  player({ id: 'p3', name: 'Cia', score: 900 }),
];
const results = {
  me: { answer: 1, points: 900 },
  p2: { answer: 0, points: 0 },
  p3: { answer: 0, points: 0 },
};

function setMotion(allowed: boolean) {
  vi.stubGlobal('matchMedia', () => ({ matches: allowed }));
}

function renderReveal(nextInMs: number) {
  const question = { index: 0, total: 5, category: 'Geografi', text: 'Fråga?', options: ['a', 'b', 'c', 'd'], durationMs: 15_000, remainingMs: 0 };
  renderWithGame(
    <QuestionView />,
    fakeGame({ room: roomState({ phase: 'reveal', question, players, reveal: { correctIndex: 1, nextInMs, results } }) })
  );
}

const annasScore = () => screen.getAllByRole('listitem')[0].querySelector('.sb-score')!;

/** Hoppar till slutet, så att testerna inte beror på hur snabb datorn är. */
const finishMotion = () => gsap.globalTimeline.getChildren(false).forEach((a) => a.progress(1));

describe('orderBefore', () => {
  it('ger ordningen innan frågans poäng delades ut', () => {
    expect(orderBefore(players, results)).toEqual(['p2', 'p3', 'me']);
  });

  it('klarar en spelare som saknar resultat för frågan', () => {
    expect(orderBefore(players, {})).toEqual(['me', 'p2', 'p3']);
  });
});

describe('ställningen efter en fråga', () => {
  it('räknar upp poängen från den förra summan till den nya', () => {
    setMotion(true);
    renderReveal(5000);
    expect(annasScore()).toHaveTextContent(/^800$/);

    finishMotion();
    expect(annasScore()).toHaveTextContent(/^1\s700$/);
  });

  it('visar slutläget direkt när rörelser är avstängda', () => {
    setMotion(false);
    renderReveal(5000);
    expect(annasScore()).toHaveTextContent(/^1\s700$/);
  });

  it('visar slutläget direkt för den som kommer in sent', () => {
    setMotion(true);
    renderReveal(1500);
    expect(annasScore()).toHaveTextContent(/^1\s700$/);
  });
});

describe('prispallen', () => {
  const lead = () => screen.getByText(/Du kom på plats/);
  const show = (list = players) => renderWithGame(<Finished />, fakeGame({ room: roomState({ phase: 'finished', players: list }) }));

  it('avslöjar inte resultatet förrän pallen är klar, men knapparna går att använda direkt', () => {
    setMotion(true);
    show();
    expect(lead()).not.toBeVisible();
    expect(screen.getByRole('button', { name: 'Spela igen' })).toBeVisible();

    finishMotion();
    expect(lead()).toBeVisible();
  });

  it('fungerar med två spelare', () => {
    setMotion(true);
    show(players.slice(0, 2));
    finishMotion();
    expect(lead()).toBeVisible();
  });

  it('visar allt direkt när rörelser är avstängda', () => {
    setMotion(false);
    show();
    expect(lead()).toBeVisible();
  });
});
