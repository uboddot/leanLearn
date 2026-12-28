import { State } from "../laf/index.js";

/**
 * One turn of a scene as the view shows it.
 * @typedef {object} Turn
 * @property {number} index position of the line in the scene
 * @property {string} speaker
 * @property {string} text the Finnish line
 * @property {string} translation the English line
 * @property {boolean} mine whether the user speaks this turn
 * @property {boolean} shown whether the Finnish is shown; a turn of the partner always, the user's own once revealed
 */

/**
 * Presentation model of a role play on one scene card: the user picks a role, then the scene goes turn by turn.
 * The partner's turns show the Finnish at once; on their own turns the user sees the English, says the line and
 * reveals the Finnish with revealTurn(). next() moves on, after the last turn onDone() is called.
 *
 * Speech hooks in through onTurn, called once for every turn that becomes current: text to speech can say a
 * partner turn, speech recognition can listen on the user's turn and call revealTurn().
 * @param {{title?: string | null, lines: {speaker: string, text: string, translation: string}[]}} scene
 * @param {{onDone?: () => void, onTurn?: (turn: Turn) => void}} [hooks]
 */
export function createSceneModel(scene, { onDone = () => {}, onTurn = () => {} } = {}) {
  const lines = scene.lines;
  /** the distinct speakers in the order they first speak */
  const roles = () => [...new Set(lines.map((line) => line.speaker))];
  // the second speaker by default, so the partner opens the scene
  const role = new State(roles()[1] ?? roles()[0]);
  const started = new State(false);
  const turn = new State(0); // index of the current turn; lines.length once the scene is done
  const turnRevealed = new State(false); // whether the user's current turn shows the Finnish

  /** "role" while picking a role, "play" during the turns, "done" after the last one */
  const phase = () => {
    if (!started.subscribe()) return "role";
    return turn.subscribe() < lines.length ? "play" : "done";
  };

  /** @returns {Turn} */
  const turnOf = (index, myRole, current, revealed) => {
    const line = lines[index];
    const mine = line.speaker === myRole;
    return {
      index,
      speaker: line.speaker,
      text: line.text,
      translation: line.translation,
      mine,
      shown: !mine || index < current || (index === current && revealed),
    };
  };
  const peekTurn = (index) => turnOf(index, role.peek(), turn.peek(), turnRevealed.peek());

  /** the turns so far, the current one last; all of them once the scene is done, none while picking a role */
  const turns = () => {
    if (!started.subscribe()) return [];
    const current = turn.subscribe();
    const myRole = role.subscribe();
    const revealed = turnRevealed.subscribe();
    const count = Math.min(current + 1, lines.length);
    return lines.slice(0, count).map((_, index) => turnOf(index, myRole, current, revealed));
  };
  /** the current turn, null while picking a role and once done */
  const current = () => (phase() === "play" ? turns()[turn.subscribe()] : null);
  /** the user's turn whose Finnish is still hidden: the view offers to reveal it instead of moving on */
  const awaitsReveal = () => {
    const now = current();
    return now !== null && !now.shown;
  };
  const isLast = () => turn.subscribe() === lines.length - 1;

  /** @param {string} speaker one of roles(); only before the scene starts */
  function setRole(speaker) {
    if (!started.peek() && roles().includes(speaker)) role.update(speaker);
  }

  function begin() {
    if (started.peek()) return;
    started.update(true);
    turn.update(0);
    turnRevealed.update(false);
    onTurn(peekTurn(0));
  }

  /** shows the Finnish of the user's current turn */
  function revealTurn() {
    if (started.peek() && turn.peek() < lines.length) turnRevealed.update(true);
  }

  /** to the next turn; the user's own turn must be revealed first. After the last turn the scene is done. */
  function next() {
    const index = turn.peek();
    if (!started.peek() || index >= lines.length || !peekTurn(index).shown) return;
    turnRevealed.update(false);
    turn.update(index + 1);
    if (index + 1 === lines.length) onDone();
    else onTurn(peekTurn(index + 1));
  }

  return {
    title: scene.title ?? null,
    roles,
    role,
    turn,
    phase,
    turns,
    current,
    awaitsReveal,
    isLast,
    setRole,
    begin,
    revealTurn,
    next,
  };
}
