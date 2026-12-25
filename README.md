<div align="center">

# 🎯 Quiz Live

**Frågesport i realtid för 2–8 spelare.**
Skapa ett rum, dela koden med dina vänner och tävla om vem som svarar snabbast.

[![Spela live](https://img.shields.io/badge/%E2%96%B6%20Spela%20live-quiz--live--kic1.onrender.com-7c5cff?style=for-the-badge)](https://quiz-live-kic1.onrender.com)

<sub>Första besöket kan ta upp till en minut medan servern startar.</sub>

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)
![Socket.io](https://img.shields.io/badge/Socket.io-4-010101?logo=socketdotio&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-PostgreSQL-2D3748?logo=prisma&logoColor=white)
![Vitest](https://img.shields.io/badge/Tester-70_st-6E9F18?logo=vitest&logoColor=white)

</div>

---

## Skärmbilder

| Startsida | Lobby |
|---|---|
| ![Startsidan](docs/start.jpg) | ![Lobbyn med tre spelare](docs/lobby.jpg) |
| **Fråga** | **Resultat efter frågan** |
| ![En fråga med nedräkning](docs/fraga.jpg) | ![Rätt svar och ställning](docs/resultat.jpg) |

## Funktioner

- **Rum med kod eller länk.** Skapa ett rum och bjud in med den fyrbokstaviga koden eller en direktlänk.
- **Lobby i realtid.** Spelare dyker upp direkt. Värden väljer kategori, antal frågor och tid per fråga.
- **Alla svarar samtidigt.** Nedräkning, och man ser hur många som har svarat, men inte vad.
- **Poäng för snabbhet.** 500–1000 poäng per rätt svar beroende på tid, plus bonus för flera rätt i rad 🔥
- **Ställning efter varje fråga.** Poängen räknas upp och spelarna glider till sin nya plats. När spelet är slut byggs prispallen i ordningen 3, 2, 1. Den som har stängt av rörelser på sin enhet ser slutläget direkt.
- **Tål tappad uppkoppling.** Låses telefonen eller bryts nätet kommer man tillbaka till samma plats, med poäng och svar kvar.
- **Topplista** med de bästa resultaten, sparad i databasen.

## Teknik

| Del | Teknik |
|---|---|
| **Frontend** | React, TypeScript, React Router, Vite, GSAP ([egen licens](https://gsap.com/standard-license), gratis att använda) |
| **Backend** | Node.js, Express, Socket.io (WebSockets) |
| **Databas** | Prisma ORM med PostgreSQL |
| **Tester** | Vitest, React Testing Library |
| **Drift** | Render |

```
quiz-live/
├── client/   React-appen
├── server/   Express, Socket.io och databasen
└── shared/   TypeScript-typer som delas av klient och server
```

## Så fungerar det

- **Servern bestämmer allt.** Den håller tiden, räknar poängen och skickar ut spelets läge till alla i rummet. Rätt svar når aldrig webbläsaren innan tiden är slut, så det går inte att fuska.
- **Samma typer i båda ändar.** Alla WebSocket-händelser är typade i `shared/`, så fel i kommunikationen mellan klient och server upptäcks redan när koden kompileras.
- **Platsen hör till spelaren, inte till anslutningen.** Varje spelare får en hemlig nyckel som sparas i fliken. Efter ett avbrott ansluter klienten igen med nyckeln och får tillbaka sin plats. I lobbyn hålls platsen i en minut, under ett spel så länge rummet finns.
- **Testbar spellogik.** Reglerna ligger i rena funktioner utan timers eller nätverk, vilket gör dem enkla att testa.

## Kom igång

Kräver Node.js 20 eller senare.

```bash
npm run setup   # installerar paket och skapar databasen med frågorna
npm run dev     # startar servern och klienten
```

Öppna http://localhost:5173 i två fönster och spela mot dig själv.

## Tester

```bash
npm test
```

70 tester: spellogik, integrationstester som spelar ett helt spel mot den riktiga servern, och komponenttester för gränssnittet.
