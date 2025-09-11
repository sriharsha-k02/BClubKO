// script.js

// ─── Global State ─────────────────────────────────────────────────────────────

let teams = {};
let quarterResults = [];
let semiResults = [];
let currentSemiFormat = 0;

// ─── Persistence Helpers ────────────────────────────────────────────────────────

window.addEventListener('DOMContentLoaded', loadTournamentData);

function getQuarterScores() {
  const scores = [];
  for (let i = 0; i < 4; i++) {
    const s1 = document.getElementById(`q${i}_score1`);
    const s2 = document.getElementById(`q${i}_score2`);
    scores.push({
      score1: s1 ? s1.value : "",
      score2: s2 ? s2.value : ""
    });
  }
  return scores;
}

function getSemiScores() {
  const scores = [];
  for (let i = 0; i < 2; i++) {
    const s1 = document.getElementById(`s${i}_score1`);
    const s2 = document.getElementById(`s${i}_score2`);
    scores.push({
      score1: s1 ? s1.value : "",
      score2: s2 ? s2.value : ""
    });
  }
  return scores;
}

function getFinalScore() {
  const s1 = document.getElementById("f_score1");
  const s2 = document.getElementById("f_score2");
  return {
    score1: s1 ? s1.value : "",
    score2: s2 ? s2.value : ""
  };
}

function saveTournamentData() {
  const data = {
    teams,
    quarterResults,
    semiResults,
    currentSemiFormat,
    quarterScores: getQuarterScores(),
    semiScores: getSemiScores(),
    finalScore: getFinalScore(),
    tournamentWinner: document.getElementById("winnerName").textContent,
    tournamentStarted: !document
      .getElementById("tournament-section")
      .classList.contains("hidden")
  };
  localStorage.setItem("tournamentData", JSON.stringify(data));
}

function loadTournamentData() {
  const raw = localStorage.getItem("tournamentData");
  if (!raw) return;
  let data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    console.warn("Could not parse saved tournament data.");
    return;
  }

  // Restore state
  teams = data.teams || {};
  quarterResults = data.quarterResults || [];
  semiResults = data.semiResults || [];
  currentSemiFormat = data.currentSemiFormat || 0;

  // Restore team names
  for (let i = 1; i <= 8; i++) {
    const inp = document.getElementById(`team${i}`);
    if (teams[i] && inp) inp.value = teams[i];
  }

  // If bracket was visible, rebuild it
  if (data.tournamentStarted && Object.keys(teams).length === 8) {
    document.getElementById("tournament-section").classList.remove("hidden");
    createQuarterFinals();

    // Quarter scores + winners
    setTimeout(() => {
      data.quarterScores.forEach((q, idx) => {
        if (q.score1 !== "") document.getElementById(`q${idx}_score1`).value = q.score1;
        if (q.score2 !== "") document.getElementById(`q${idx}_score2`).value = q.score2;
        if (q.score1 !== "" && q.score2 !== "") updateQuarterMatch(idx, true);
      });
    }, 100);

    // Semis
    if (currentSemiFormat > 0) {
      setTimeout(() => {
        setSemiFinals(currentSemiFormat);

        setTimeout(() => {
          data.semiScores.forEach((s, idx) => {
            if (s.score1 !== "")
              document.getElementById(`s${idx}_score1`).value = s.score1;
            if (s.score2 !== "")
              document.getElementById(`s${idx}_score2`).value = s.score2;
            if (s.score1 !== "" && s.score2 !== "")
              updateSemiMatch(idx, true);
          });
        }, 200);

        // Final
        if (semiResults.filter(Boolean).length === 2) {
          setTimeout(() => {
            createFinal();

            setTimeout(() => {
              const f = data.finalScore;
              if (f.score1 !== "") document.getElementById("f_score1").value = f.score1;
              if (f.score2 !== "") document.getElementById("f_score2").value = f.score2;
              if (f.score1 !== "" && f.score2 !== "") updateFinal(true);

              // Winner banner
              if (data.tournamentWinner) {
                document.getElementById("winnerName").textContent =
                  data.tournamentWinner;
                document.getElementById("winner").classList.remove("hidden");
              }
            }, 300);
          }, 400);
        }
      }, 200);
    }
  }
}

// ─── Team Setup ────────────────────────────────────────────────────────────────

function saveTeamNames() {
  teams = {};
  for (let i = 1; i <= 8; i++) {
    const val = document.getElementById(`team${i}`).value.trim();
    if (val) teams[i] = val;
  }
  saveTournamentData();
}

function startTournament() {
  // Validate
  for (let i = 1; i <= 8; i++) {
    if (!document.getElementById(`team${i}`).value.trim()) {
      alert(`Please enter name for Team ${i}`);
      return;
    }
  }

  saveTeamNames();
  quarterResults = [];
  semiResults = [];
  currentSemiFormat = 0;

  document.getElementById("tournament-section").classList.remove("hidden");
  document.getElementById("winner").classList.add("hidden");
  createQuarterFinals();
  saveTournamentData();
}

// ─── Quarter Finals ───────────────────────────────────────────────────────────

function createQuarterFinals() {
  const container = document.getElementById("quarterFinals");
  container.innerHTML = "";
  const matchups = [
    [1, 8],
    [2, 7],
    [3, 6],
    [4, 5]
  ];

  matchups.forEach((pair, idx) => {
    const div = document.createElement("div");
    div.className = "match";
    div.innerHTML = `
      <div class="game-number">Quarterfinal ${idx + 1}</div>
      <div class="team">
        <span id="q${idx}_team1" class="team-name">${teams[pair[0]]}</span>
        <input id="q${idx}_score1" type="number" min="0" class="score-input"
               onchange="updateQuarterMatch(${idx})">
      </div>
      <div class="vs">VS</div>
      <div class="team">
        <span id="q${idx}_team2" class="team-name">${teams[pair[1]]}</span>
        <input id="q${idx}_score2" type="number" min="0" class="score-input"
               onchange="updateQuarterMatch(${idx})">
      </div>`;
    container.appendChild(div);
  });
}

/**
 * Called whenever a quarter-final match score changes.
 * Updates the winner styling, stores the result, and triggers semi-final availability.
 *
 * @param {number} matchIndex - Index of the quarter-final (0 to 3).
 * @param {boolean} [skipSave=false] - If true, skips persisting to localStorage.
 */
function updateQuarterMatch(matchIndex, skipSave = false) {
  const score1 = parseInt(document.getElementById(`q${matchIndex}_score1`).value) || 0;
  const score2 = parseInt(document.getElementById(`q${matchIndex}_score2`).value) || 0;

  // Do nothing if both scores are zero or empty
  if (score1 === 0 && score2 === 0) return;

  const team1El = document.getElementById(`q${matchIndex}_team1`);
  const team2El = document.getElementById(`q${matchIndex}_team2`);
  const matchEl = team1El.closest('.match');

  // Reset previous styling
  team1El.classList.remove('winner');
  team2El.classList.remove('winner');
  matchEl.classList.remove('completed');

  // Determine and mark the winner
  if (score1 > score2) {
    team1El.classList.add('winner');
    quarterResults[matchIndex] = {
      winner: team1El.textContent,
      winnerTeam: getTeamNumberByName(team1El.textContent)
    };
  }
  else if (score2 > score1) {
    team2El.classList.add('winner');
    quarterResults[matchIndex] = {
      winner: team2El.textContent,
      winnerTeam: getTeamNumberByName(team2El.textContent)
    };
  }
  else {
    // Tie: clear this match’s result and re-check
    quarterResults[matchIndex] = null;
    checkQuarterCompletion();
    if (!skipSave) saveTournamentData();
    return;
  }

  // Mark match as completed in the UI
  matchEl.classList.add('completed');

  // Enable or disable semi-final options
  checkQuarterCompletion();

  // Persist updated state
  if (!skipSave) saveTournamentData();
}

// ─── Continues from updateQuarterMatch(matchIndex, skipSave) ────────────────

/**
 * Map a team’s display name back to its original seed number.
 */
function getTeamNumberByName(name) {
  return parseInt(
    Object.keys(teams).find(key => teams[key] === name),
    10
  );
}

/**
 * Once all four quarter‐finals have winners, enable the semi‐final buttons.
 * Otherwise, clear any semi/final matches in progress.
 */
function checkQuarterCompletion() {
  const allDone = quarterResults.filter(r => r).length === 4;
  ['semiOption1', 'semiOption2'].forEach(id => {
    const btn = document.getElementById(id);
    btn.disabled = !allDone;
    btn.style.opacity = allDone ? '1' : '0.5';
  });

  if (!allDone) {
    document.getElementById('semiFinals').innerHTML = '';
    document.getElementById('final').innerHTML = '';
    semiResults = [];
    currentSemiFormat = 0;
  }
}

/**
 * Build the two semi-final matchups based on the chosen format:
 *  format 1 → 1st vs 3rd & 2nd vs 4th
 *  format 2 → 1st vs 4th & 2nd vs 3rd
 */
function setSemiFinals(format) {
  currentSemiFormat = format;

  // Toggle button styles
  document.getElementById('semiOption1').className =
    format === 1 ? 'btn btn-primary' : 'btn btn-secondary';
  document.getElementById('semiOption2').className =
    format === 2 ? 'btn btn-primary' : 'btn btn-secondary';

  // Sort quarter winners by their original seed
  const sorted = quarterResults
    .slice()
    .sort((a, b) => a.winnerTeam - b.winnerTeam)
    .map(r => r.winner);

  // Determine semi-final pairs
  const pairs =
    format === 1
      ? [[sorted[0], sorted[2]], [sorted[1], sorted[3]]]
      : [[sorted[0], sorted[3]], [sorted[1], sorted[2]]];

  // Render them
  const semiContainer = document.getElementById('semiFinals');
  semiContainer.innerHTML = '';
  semiResults = [];
  pairs.forEach((match, idx) => {
    const div = document.createElement('div');
    div.className = 'match';
    div.innerHTML = `
      <div class="game-number">Semifinal ${idx + 1}</div>
      <div class="team">
        <span id="s${idx}_team1" class="team-name">${match[0]}</span>
        <input
          id="s${idx}_score1"
          class="score-input"
          type="number"
          min="0"
          onchange="updateSemiMatch(${idx})"
        />
      </div>
      <div class="vs">VS</div>
      <div class="team">
        <span id="s${idx}_team2" class="team-name">${match[1]}</span>
        <input
          id="s${idx}_score2"
          class="score-input"
          type="number"
          min="0"
          onchange="updateSemiMatch(${idx})"
        />
      </div>
    `;
    semiContainer.appendChild(div);
  });

  // Clear any existing final round
  document.getElementById('final').innerHTML = '';
  saveTournamentData();
}

/**
 * Called when a semi-final score changes.
 * Determines the winner, updates styling, and — if both semis done — calls createFinal().
 */
function updateSemiMatch(matchIndex, skipSave = false) {
  const s1 = parseInt(document.getElementById(`s${matchIndex}_score1`).value) || 0;
  const s2 = parseInt(document.getElementById(`s${matchIndex}_score2`).value) || 0;

  // No scores entered yet
  if (s1 === 0 && s2 === 0) return;

  const t1El = document.getElementById(`s${matchIndex}_team1`);
  const t2El = document.getElementById(`s${matchIndex}_team2`);
  const matchEl = t1El.closest('.match');

  // Reset styling
  t1El.classList.remove('winner');
  t2El.classList.remove('winner');
  matchEl.classList.remove('completed');

  let winner;
  if (s1 > s2) {
    t1El.classList.add('winner');
    winner = t1El.textContent;
  } else if (s2 > s1) {
    t2El.classList.add('winner');
    winner = t2El.textContent;
  } else {
    // Tie → clear and exit
    semiResults[matchIndex] = null;
    checkSemiCompletion();
    if (!skipSave) saveTournamentData();
    return;
  }

  semiResults[matchIndex] = winner;
  matchEl.classList.add('completed');
  checkSemiCompletion();
  if (!skipSave) saveTournamentData();
}

/**
 * Once both semis have winners, build the Final.
 * Otherwise, clear the final container.
 */
function checkSemiCompletion() {
  if (semiResults.filter(r => r).length === 2) {
    createFinal();
  } else {
    document.getElementById('final').innerHTML = '';
  }
}

/**
 * Render the Final match between the two semi-final winners.
 */
function createFinal() {
  const container = document.getElementById('final');
  container.innerHTML = '';
  const div = document.createElement('div');
  div.className = 'match';
  div.innerHTML = `
    <div class="game-number">Final</div>
    <div class="team">
      <span id="f_team1" class="team-name">${semiResults[0]}</span>
      <input
        id="f_score1"
        class="score-input"
        type="number"
        min="0"
        onchange="updateFinal()"
      />
    </div>
    <div class="vs">VS</div>
    <div class="team">
      <span id="f_team2" class="team-name">${semiResults[1]}</span>
      <input
        id="f_score2"
        class="score-input"
        type="number"
        min="0"
        onchange="updateFinal()"
      />
    </div>
  `;
  container.appendChild(div);
  saveTournamentData();
}

/**
 * Called when the Final’s scores change.
 * Highlights the champion and shows the winner banner.
 */
function updateFinal(skipSave = false) {
  const score1 = parseInt(document.getElementById('f_score1').value) || 0;
  const score2 = parseInt(document.getElementById('f_score2').value) || 0;
  if (score1 === 0 && score2 === 0) return;

  const t1El = document.getElementById('f_team1');
  const t2El = document.getElementById('f_team2');
  const matchEl = t1El.closest('.match');

  // Reset styling
  t1El.classList.remove('winner');
  t2El.classList.remove('winner');
  matchEl.classList.remove('completed');

  let champion;
  if (score1 > score2) {
    t1El.classList.add('winner');
    champion = t1El.textContent;
  } else if (score2 > score1) {
    t2El.classList.add('winner');
    champion = t2El.textContent;
  } else {
    // Tie → hide banner and save
    document.getElementById('winner').classList.add('hidden');
    if (!skipSave) saveTournamentData();
    return;
  }

  matchEl.classList.add('completed');
  document.getElementById('winnerName').textContent = champion;
  document.getElementById('winner').classList.remove('hidden');

  if (!skipSave) saveTournamentData();
}

/**
 * Reset everything back to day-one.
 * Clears inputs, state variables, and localStorage.
 */
function resetTournament() {
  // Clear team inputs
  for (let i = 1; i <= 8; i++) {
    document.getElementById(`team${i}`).value = '';
  }

  // Hide bracket & winner banner
  document.getElementById('tournament-section').classList.add('hidden');
  document.getElementById('winner').classList.add('hidden');

  // Reset in-memory state
  teams = {};
  quarterResults = [];
  semiResults = [];
  currentSemiFormat = 0;

  // Remove saved data
  localStorage.removeItem('tournamentData');
}