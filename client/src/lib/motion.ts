// Rörelserna efter en fråga och på prispallen. React ritar alltid slutläget, och GSAP spelar
// vägen dit. Är rörelser avstängda på enheten körs inget här, och man ser slutläget direkt.
import { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import { gsap } from 'gsap';
import type { PublicPlayer, RevealInfo } from '@quiz/shared';
import { formatScore, ranked } from './helpers.ts';

gsap.registerPlugin(useGSAP);

/** Har så här lite av pausen gått kvar kom man in sent, och då visas ställningen direkt. */
const MIN_TIME_LEFT_MS = 3000;

function motionAllowed(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
}

/** Spelarnas id i den ordning de låg innan frågans poäng delades ut. */
export function orderBefore(players: PublicPlayer[], results: RevealInfo['results']): string[] {
  return ranked(players.map((p) => ({ ...p, score: p.score - (results[p.id]?.points ?? 0) }))).map((p) => p.id);
}

/** Poängen räknas upp, och sedan glider raderna från sin förra plats till den nya. */
export function useScoreboardMotion(players: PublicPlayer[], reveal: RevealInfo) {
  const list = useRef<HTMLOListElement>(null);

  useGSAP(
    () => {
      if (!motionAllowed() || reveal.nextInMs < MIN_TIME_LEFT_MS) return;
      const now = ranked(players);
      const before = orderBefore(players, reveal.results);
      const rows = new Map(now.map((p, i) => [p.id, list.current!.children[i] as HTMLElement]));

      // Raderna kan vara olika höga, så de gamla platserna räknas fram en rad i taget.
      const oldTop = new Map<string, number>();
      let top = rows.get(now[0].id)!.offsetTop;
      for (const id of before) {
        oldTop.set(id, top);
        top += rows.get(id)!.offsetHeight;
      }

      const tl = gsap.timeline();
      now.forEach((p, i) => {
        const row = rows.get(p.id)!;
        const gained = reveal.results[p.id]?.points ?? 0;
        if (gained > 0) {
          const score = row.querySelector('.sb-score')!;
          const counter = { value: p.score - gained };
          const show = () => {
            score.textContent = formatScore(Math.round(counter.value));
          };
          show();
          tl.to(counter, { value: p.score, duration: 0.8, ease: 'power2.out', onUpdate: show }, 0.3);
        }
        const climbed = before.indexOf(p.id) - i;
        if (climbed !== 0) {
          // Den som klättrar glider över den som blir omkörd. Placeringen visas när raden är framme.
          tl.from(row, { y: oldTop.get(p.id)! - row.offsetTop, duration: 0.7, ease: 'power3.inOut' }, 1.2);
          tl.set(row, { zIndex: climbed > 0 ? 2 : 1 }, 0);
          tl.from(row.querySelector('.place'), { opacity: 0, duration: 0.2 }, 1.9);
        }
      });
    },
    { scope: list }
  );

  return list;
}

/** Pallen byggs i ordningen tre, tvåa, etta. Resten av resultatet visas sist, så att inget avslöjas. */
export function usePodiumMotion() {
  const section = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      if (!motionAllowed()) return;
      const tl = gsap.timeline({ delay: 0.3 });
      for (const n of [3, 2, 1]) {
        // Med två spelare finns ingen trea.
        const step = section.current?.querySelector(`.podium-${n}`);
        if (!step) continue;
        const block = { scaleY: 0, transformOrigin: 'bottom', duration: n === 1 ? 0.7 : 0.4, ease: 'power3.out' };
        tl.from(step.querySelector('.podium-block'), block, n === 1 ? '+=0.4' : '+=0.15');
        tl.from(step.querySelectorAll('.avatar, .podium-name, .podium-score'), { autoAlpha: 0, y: 16, duration: 0.35, ease: 'power2.out' }, '-=0.1');
      }
      tl.from('.lead, .card', { autoAlpha: 0, duration: 0.4 }, '+=0.2');
    },
    { scope: section }
  );

  return section;
}
