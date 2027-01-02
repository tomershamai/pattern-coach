// Bots that make human-sized mistakes. Stockfish scores the moves; the level decides how often,
// and how badly, the bot goes wrong.
import { Chess } from '../vendor/chess.js';
import { winPct, play, VAL } from './core.js';

// level: about which Chess.com rating it plays like (measured, see docs/FINDINGS.md). about, win, lose: only for fun. They all simply play like people of their level.
export const BOTS = [
  { id: 'pip', name: 'Root', level: 100, about: '300 years old, and still working on his first branch.',
    win: 'Slowly, slowly.', lose: 'I will grow from this.', temp: 12, slip: .38 },
  { id: 'plume', name: 'Thorn', level: 250, about: 'She accepts roses. She never accepts a draw.',
    win: 'Every rose has one.', lose: 'Take a rose, and leave.', temp: 10, slip: .3 },
  { id: 'dana', name: 'Tomb', level: 400, about: 'Slept for a thousand years. Nobody told him how far the queen can move now.',
    win: 'Now I can rest again.', lose: 'Wake me in a thousand years.', temp: 8, slip: .24 },
  { id: 'pepper', name: 'Ember', level: 550, about: 'Somebody once asked him to play a quiet game. The table is gone.',
    win: 'You came too close to the fire.', lose: 'I burned out.', temp: 7, slip: .18 },
  { id: 'omri', name: 'Bone', level: 700, about: 'He has no skin in the game, and he still hates losing.',
    win: 'I felt that in my bones.', lose: 'It is fine. I was dead before.', temp: 6, slip: .14 },
  { id: 'button', name: 'Iron', level: 850, about: 'Went into his castle in 1342. Has not come out since.',
    win: 'The castle stands.', lose: 'So that is where the hole was.', temp: 5, slip: .1 },
  { id: 'noa', name: 'Gorgon', level: 1000, about: 'Her last opponent is still thinking. He is a statue now.',
    win: 'Do not look so petrified.', lose: 'You looked me in the eye. Respect.', temp: 4, slip: .06 },
  { id: 'salt', name: 'Axe', level: 1150, about: 'If he can chop it, he chops it. He thinks about it later.',
    win: 'A clean cut.', lose: 'I chopped the wrong thing again.', temp: 3, slip: .04 },
  { id: 'viktor', name: 'Oracle', level: 1350, about: 'Knew that you would choose this opponent. Will not say how it ends.',
    win: 'I saw this coming.', lose: 'I saw this coming too.', temp: 2, slip: .015 },
  { id: 'bolt', name: 'Tide', level: 1450, about: 'Went down to find one lost pawn. That was ninety years ago.',
    win: 'You were out of your depth.', lose: 'The water goes back. For now.', temp: 1, slip: 0 },
  { id: 'stone', name: 'Gravel', level: 1650, about: 'Once thought about a move for 900 years. It was not even a good one.',
    win: 'That was quick. Only one evening.', lose: 'Good. Something to remember for a while.', temp: 0, slip: 0 },
  { id: 'tangle', name: 'Void', level: 1950, about: 'Nobody knows who is inside. The pieces it takes are never found.',
    win: 'Nothing is left.', lose: 'Impossible. Something came back out.', temp: 0, slip: 0 },
  { id: 'tyrant', name: 'Tyrant', level: 2100, about: 'His crown sank over his eyes years ago. He never noticed. He only looks down on people.',
    win: 'Kneel.', lose: 'This game never happened. Burn the board.', temp: 0, slip: 0 },
  { id: 'splice', name: 'Splice', level: 2300, about: 'Only a small part of his face is still human. That part enjoys the game. The rest only counts.',
    win: 'Every part of me agrees. You lost.', lose: 'The human part is proud of you. The other parts are checking the numbers.', temp: 0, slip: 0 },
];
export const epd = fen => fen.split(' ').slice(0, 4).join(' ');
// Winning chances, plus a little for raw material so a won game still gets finished.
const value = s => winPct(s) + (s.mate !== undefined ? (s.mate > 0 ? 60 - s.mate * 2 : -60 - s.mate * 2) : Math.max(-3000, Math.min(3000, s.cp)) / 60);
const pickBy = (a, w, rnd) => { let t = a.reduce((s, x) => s + w(x), 0) * rnd(); for (const x of a) { t -= w(x); if (t <= 0) return x; } return a.at(-1); };

// A slip is a move that looks natural but forgets the opponent's reply.
function natural(m, inCheck) {
  let w = 1; if (m.captured) w += VAL[m.captured] * 2; if (/[+#]/.test(m.san)) w += 2;
  if ('cdef'.includes(m.to[0]) && '3456'.includes(m.to[1])) w += 1.5; if ('nb'.includes(m.piece) && '18'.includes(m.from[1])) w += 2;
  if (m.piece === 'k' && !inCheck && !/O-O/.test(m.san)) w *= .3; return w;
}
export async function botMove(fen, bot, engine, { book, rnd = Math.random } = {}) {
  const ch = new Chess(fen), legal = ch.moves({ verbose: true }); if (legal.length === 1) return legal[0].lan;
  const known = book?.[epd(fen)];
  if (known && bot.temp < 8) { const a = Object.entries(known), u = pickBy(a, x => x[1], rnd)[0]; if (legal.some(m => m.lan === u)) return u; }
  if (!bot.temp) return (await engine.eval(fen, 150000, true)).pv[0];
  if (rnd() < bot.slip) return pickBy(legal, m => natural(m, ch.inCheck()), rnd).lan;
  const list = (await engine.moves(fen, Math.min(legal.length, 24), 18000)).map(x => ({ u: x.uci, w: value(x.score) }));
  if (!list.length) return legal[0].lan;
  const top = Math.max(...list.map(x => x.w));
  return pickBy(list, x => Math.exp((x.w - top) / bot.temp), rnd).u;
}
