// The coach: what he says and how much of it. Only text, no screen: easy to test.

// ---------- one sentence instead of four ----------
// The arrows and the red square show where; "Tell me more" opens the complete text. Nothing new is said here.
const words = t => t.split(/\s+/).filter(Boolean).length, cap = t => /^[a-h]x?[a-h]?[1-8]/.test(t) ? t : t[0].toUpperCase() + t.slice(1);      // "b3" is a move, not a word
const split = t => t.split(/(?<=[.!?])\s+(?=[A-Z0-9])/);
const EXTRA = [/^Your chance to win (goes|stays)/, /^After \S+, it is \d+%/, /^This (gives|is) /, /^A \w+ is worth more/, /^Your \w+ on \S+ was protecting/, /^When few pieces/, /^A pawn can't go back/, /^The king has no safe square/, /^After it moved,/, /^(Only one of them|You must answer)/];
export const LIMIT = 16;
export function brief(text) {
  if (!text || words(text) <= 13) return text;
  let t = text.replace(/Your (\w+) on \S+ was protecting the (.+?) on (\S+?)\. After it moved, the \2 lost this protection\. \S+ wins the \2, .*$/, 'Your $1 no longer protects the $2 on $3.')
    .replace(/Your (\w+) on \S+ was protecting the (.+?) on (\S+?)\. After it moved, the \2 lost this protection\. You lose .*$/, 'Your $1 no longer protects the $2 on $3.')
    
    .replace(/^(\S+) is not a bad idea, but another move was much better\.(?=.*(You could|One of your|A pawn move|This was a good))/, 'Another move was much better.')
    .replace(/The next moves are [^.]*?\. Then /, '').replace(/^The next moves? (?:is|are) [^.]*?\. /, '');
  let l = split(t); const main = l.filter(s => !EXTRA.some(r => r.test(s)));
  // Only numbers: one of them is enough.
  if (!main.length) { const m = text.match(/stays (\d+%)\. After (\S+), it is (\d+%)/); return m ? `You keep your ${m[1]} chance to win.` : l[0]; }
  let out = cap(main[0]).replace(/^It also /, 'It ');
  if (words(out) > LIMIT) out = out.replace(/ on [a-h][1-8]\b/g, '');                      // the squares are marked on the board
  if (words(out) > LIMIT + 2) out = out.replace(/,? (because|so|but after|and then) .*$/, '.');
  if (words(out) > LIMIT + 4) out = out.replace(/[:;] .*$/, '.').replace(/ \([^)]*\)/, '');
  const two = main[1] && !/was under attack|^It also/.test(main[1]) && words(out) + words(main[1]) <= LIMIT ? ` ${main[1]}` : ''; return out + two;
}

// ---------- what he says after an answer. Always true, and the first word always tells right from wrong. ----------
// run: right answers in a row, own: a mistake from your own game, n: how many questions so far (so it changes, but never by chance)
export function react(right, { run = 0, own = false, n = 0, miss = 0 } = {}) {
  if (right) return run >= 3 ? `Correct! ${run} in a row` : own ? 'Correct! You fixed your own mistake' : ['Correct! Good eyes', 'Correct', 'Correct! Well seen'][n % 3];
  return miss >= 2 ? 'Not correct. Take your time' : ['Not correct. Let me show you', 'Not correct. Watch this'][n % 2];
}
// The first words on the Focus page.
export function hello({ first, fresh, done, trained, goal, hour }) {
  if (first) return 'Hi, I am your coach';
  if (done) return 'You did everything for today!';
  if (fresh && fresh.n && fresh.clean === fresh.n) return 'I saw your new games. Great work!';
  if (fresh && fresh.n && fresh.clean < fresh.n) return 'I saw your new games. Remember this:';
  if (trained >= goal) return 'You reached your goal for this week!';
  return hour < 12 ? 'Good morning! Remember this:' : hour < 18 ? 'Good to see you! Remember this:' : 'Good evening! Remember this:';
}
