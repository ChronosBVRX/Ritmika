// ═══ ESTADO DEL JUEGO ═══
// Módulo extraído de tv.html
// ==============================================

function saveGameState() {
  try {
    const data = {
      v: 1,
      savedAt: Date.now(),
      gameMode: state.gameMode,
      players: state.players.filter(p => !p.disconnected).map(p => ({
        name: p.name, avatarId: p.avatarId,
        score: p.score || 0, genres: p.genres || [],
        artists: p.artists || [], tomatazos: p.tomatazos || 0,
      })),
      round: state.round,
      currentSingerIdx: state.currentSingerIdx,
      songQueue: state.songQueue,
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (e) { /* ignore */ }
}

function loadSavedGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data.players || !data.players.length || Date.now() - data.savedAt > SAVE_TTL) {
      localStorage.removeItem(SAVE_KEY);
      return null;
    }
    // Set gameMode globally on restore if not already set, but state object is populated later by caller
    return data;
  } catch (e) { return null; }
}

function clearSavedGame() {
  localStorage.removeItem(SAVE_KEY);
}

const TOMATAZO_COST = 10;
const FREE_TOMATOES_PER_PLAYER = 1;
const CHALLENGE_BONUS = 20;
const BLACKOUT_SURVIVE_BONUS = 20;
const ROUND3_MULTIPLIER = 1.5;
const R2_REVENGE_THRESHOLD = 75;
const R2_REVENGE_BONUS = 20;
const R2_REVENGE_PENALTY = 15;
const R2_CROSSFIRE_THRESHOLD = 45;
const R2_CROSSFIRE_BONUS = 15;

const state = {
  roomCode:   null,
  localIP:    '127.0.0.1',
  hotspotSSID: 'Ritmika',
  hotspotPassword: '',
  gameMode:   'clasico',
  players:    [],   // { socketId, name, avatarId, score, genres, artists, tomatazos }
  round:      0,    // 0=lobby, 1, 2, 3
  isRestored: false, // true si se restauró desde localStorage
  singerQueue:  [],
  currentSingerIdx: 0,
  currentSong:  null,
  votes:        [],
  audioSabotageCount: 0,
  AUDIO_SABOTAGE_THRESHOLD: 3,
  songQueue:    [],  // songs already used
  tomatazoCounts: {},
  freeTomatoes: {},
  sabotageCounts: {},
  currentChallenge: null,
  currentAssignment: null,
  songLimitSeconds: null,
  songStartOffset: 0,
  blackoutTriggeredCount: 0,
  challengeVotes: [],
  challengeVotedBy: new Set(),
  assignedSongs: {}, // targetSocketId → { attackerName, songId }
};