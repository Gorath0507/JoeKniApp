(() => {
  const STORAGE_KEY = "joekniapp_state_v1";
  const MAX_PLAYERS = 5;
  const MIN_PLAYERS = 1;
  const SINGLE_GAME_COUNT = 6;
  const BONUS_THRESHOLD = 63;
  const BONUS_POINTS = 35;

  const CATEGORIES = [
    { id: "ones", section: "upper", label: "Einser", sub: "Nur Einser · Soll: 3 (3×)", pip: "1", targetFace: 1 },
    { id: "twos", section: "upper", label: "Zweier", sub: "Nur Zweier · Soll: 6 (3×)", pip: "2", targetFace: 2 },
    { id: "threes", section: "upper", label: "Dreier", sub: "Nur Dreier · Soll: 9 (3×)", pip: "3", targetFace: 3 },
    { id: "fours", section: "upper", label: "Vierer", sub: "Nur Vierer · Soll: 12 (3×)", pip: "4", targetFace: 4 },
    { id: "fives", section: "upper", label: "Fünfer", sub: "Nur Fünfer · Soll: 15 (3×)", pip: "5", targetFace: 5 },
    { id: "sixes", section: "upper", label: "Sechser", sub: "Nur Sechser · Soll: 18 (3×)", pip: "6", targetFace: 6 },

    { id: "three_kind", section: "lower", label: "Dreierpasch", sub: "Alle Augen zählen", pip: "3×" },
    { id: "four_kind", section: "lower", label: "Viererpasch", sub: "Alle Augen zählen", pip: "4×" },
    { id: "full_house", section: "lower", label: "Full House", sub: "25 Punkte", pip: "FH", fixedScore: 25 },
    { id: "small_straight", section: "lower", label: "Kleine Straße", sub: "30 Punkte (4 in Folge)", pip: "KS", fixedScore: 30 },
    { id: "large_straight", section: "lower", label: "Große Straße", sub: "40 Punkte (5 in Folge)", pip: "GS", fixedScore: 40 },
    { id: "kniffel", section: "lower", label: "5 Gleiche", sub: "50 Punkte (alle Würfel gleich)", pip: "5×", fixedScore: 50 },
    { id: "extra_kniffel", section: "lower", optional: true, isCount: true, unitPoints: 50, label: "Zusatz-5-Gleiche", sub: "Anzahl eingeben (je +50 Punkte)", pip: "+50" },
    { id: "chance", section: "lower", label: "Chance", sub: "Alle Augen zählen", pip: "?" }
  ];
  const STANDARD_CATEGORIES = CATEGORIES.filter((c) => !c.optional);

  // Pip coordinates on a 36x36 viewBox
  const PIP_POSITIONS = {
    1: [[18, 18]],
    2: [[10, 10], [26, 26]],
    3: [[10, 10], [18, 18], [26, 26]],
    4: [[10, 10], [26, 10], [10, 26], [26, 26]],
    5: [[10, 10], [26, 10], [18, 18], [10, 26], [26, 26]],
    6: [[10, 9], [26, 9], [10, 18], [26, 18], [10, 27], [26, 27]]
  };

  function createDieSVG(face) {
    const pips = PIP_POSITIONS[face] || [];
    const circles = pips
      .map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="3.1" fill="#1c2420" />`)
      .join("");
    return `<svg class="die-svg" viewBox="0 0 36 36" aria-hidden="true">${circles}</svg>`;
  }

  function createSingleGames() {
    const games = [];
    for (let i = 1; i <= SINGLE_GAME_COUNT; i++) {
      games.push({ id: `g${i}`, name: `Spiel ${i}`, scores: {}, diceUsed: {} });
    }
    return games;
  }

  function createDefaultState() {
    return {
      gameMode: "single", // "single" | "multi"
      players: [
        { id: "p1", name: "Spieler 1", scores: {}, diceUsed: {} }
      ],
      singleGames: createSingleGames(),
      activePlayerIndex: 0,
      activeGameIndex: 0,
      lastInputMode: "dice",
      enableExtraKniffel: true,
      gameStarted: false
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.players) || parsed.players.length < MIN_PLAYERS) {
        return createDefaultState();
      }
      parsed.players = parsed.players.slice(0, MAX_PLAYERS).map((p, idx) => ({
        id: p.id || `p${idx + 1}`,
        name: typeof p.name === "string" && p.name.trim() ? p.name.trim() : `Spieler ${idx + 1}`,
        scores: p.scores && typeof p.scores === "object" ? p.scores : {},
        diceUsed: p.diceUsed && typeof p.diceUsed === "object" ? p.diceUsed : {}
      }));
      if (parsed.gameMode !== "single" && parsed.gameMode !== "multi") {
        parsed.gameMode = parsed.players.length === 1 ? "single" : "multi";
      }
      if (!Array.isArray(parsed.singleGames) || parsed.singleGames.length !== SINGLE_GAME_COUNT) {
        parsed.singleGames = createSingleGames();
      } else {
        parsed.singleGames = parsed.singleGames.map((g, idx) => ({
          id: g.id || `g${idx + 1}`,
          name: typeof g.name === "string" && g.name.trim() ? g.name.trim() : `Spiel ${idx + 1}`,
          scores: g.scores && typeof g.scores === "object" ? g.scores : {},
          diceUsed: g.diceUsed && typeof g.diceUsed === "object" ? g.diceUsed : {}
        }));
      }
      if (
        typeof parsed.activePlayerIndex !== "number" ||
        parsed.activePlayerIndex < 0 ||
        parsed.activePlayerIndex >= parsed.players.length
      ) {
        parsed.activePlayerIndex = 0;
      }
      if (
        typeof parsed.activeGameIndex !== "number" ||
        parsed.activeGameIndex < 0 ||
        parsed.activeGameIndex >= SINGLE_GAME_COUNT
      ) {
        parsed.activeGameIndex = 0;
      }
      if (typeof parsed.enableExtraKniffel !== "boolean") {
        parsed.enableExtraKniffel = true;
      }
      if (typeof parsed.gameStarted !== "boolean") {
        parsed.gameStarted =
          parsed.players.some((p) => Object.keys(p.scores).length > 0) ||
          parsed.singleGames.some((g) => Object.keys(g.scores).length > 0);
      }
      return parsed;
    } catch {
      return createDefaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  let state = loadState();

  function getColumns() {
    return state.gameMode === "single" ? state.singleGames : state.players;
  }

  function getActiveColumnIndex() {
    return state.gameMode === "single" ? state.activeGameIndex : state.activePlayerIndex;
  }

  // Modal state
  let editingTarget = null; // { playerIndex, catId }
  let modalMode = state.lastInputMode || "dice";
  let selectedDice = [];

  // DOM Elements
  const scorecardHead = document.getElementById("scorecard-head");
  const scorecardBody = document.getElementById("scorecard-body");
  const activePlayerNameEl = document.getElementById("active-player-name");
  const roundBadgeEl = document.getElementById("round-badge");
  const playerCountBadgeEl = document.getElementById("player-count-badge");
  const winnerBanner = document.getElementById("winner-banner");
  const winnerSummary = document.getElementById("winner-summary");
  const rankingList = document.getElementById("ranking-list");

  // Score modal elements
  const scoreModal = document.getElementById("score-modal");
  const modalPlayerTag = document.getElementById("modal-player-tag");
  const modalTitle = document.getElementById("modal-title");
  const modalDesc = document.getElementById("modal-desc");
  const tabDice = document.getElementById("tab-dice");
  const tabSum = document.getElementById("tab-sum");
  const panelDice = document.getElementById("panel-dice");
  const panelSum = document.getElementById("panel-sum");
  const selectedDiceRow = document.getElementById("selected-dice-row");
  const dicePalette = document.getElementById("dice-palette");
  const diceFilledCount = document.getElementById("dice-filled-count");
  const dicePreviewHint = document.getElementById("dice-preview-hint");
  const dicePreviewScore = document.getElementById("dice-preview-score");
  const quickPresetsContainer = document.getElementById("quick-presets-container");
  const quickPresets = document.getElementById("quick-presets");
  const directSumInput = document.getElementById("direct-sum-input");
  const sumValidationHint = document.getElementById("sum-validation-hint");
  const btnClearCell = document.getElementById("btn-clear-cell");
  const btnSaveScore = document.getElementById("btn-save-score");

  // Players modal elements
  const playersModal = document.getElementById("players-modal");
  const playersListEl = document.getElementById("players-list");
  const btnAddPlayer = document.getElementById("btn-add-player");

  // Calculations
  function formatDiff(diff) {
    if (diff > 0) return { text: `+${diff}`, cls: "diff-pos" };
    if (diff < 0) return { text: `${diff}`, cls: "diff-neg" };
    return { text: "±0", cls: "diff-zero" };
  }

  function getPlayerTotals(player) {
    let upperSum = 0;
    let upperDiffSum = 0;
    let upperFilledCount = 0;
    let lowerSum = 0;
    let filledCount = 0;

    for (const cat of CATEGORIES) {
      if (cat.id === "extra_kniffel" && !state.enableExtraKniffel) continue;
      const val = player.scores[cat.id];
      if (typeof val === "number") {
        if (!cat.optional) filledCount++;
        if (cat.section === "upper") {
          upperSum += val;
          upperDiffSum += val - cat.targetFace * 3;
          upperFilledCount++;
        } else {
          lowerSum += cat.isCount ? val * cat.unitPoints : val;
        }
      }
    }

    const bonus = upperSum >= BONUS_THRESHOLD ? BONUS_POINTS : 0;
    const upperTotal = upperSum + bonus;
    const grandTotal = upperTotal + lowerSum;

    return {
      upperSum,
      upperDiffSum,
      upperFilledCount,
      bonus,
      upperTotal,
      lowerSum,
      grandTotal,
      filledCount,
      remainingToBonus: Math.max(0, BONUS_THRESHOLD - upperSum)
    };
  }

  function calculateScoreFromDice(catId, dice) {
    const counts = [0, 0, 0, 0, 0, 0, 0];
    let sum = 0;
    for (const d of dice) {
      counts[d]++;
      sum += d;
    }

    const cat = CATEGORIES.find((c) => c.id === catId);
    if (!cat) return { score: 0, valid: false, complete: false, message: "" };

    if (cat.section === "upper") {
      const score = counts[cat.targetFace] * cat.targetFace;
      return {
        score,
        valid: true,
        complete: dice.length > 0,
        message: dice.length === 0 ? "Würfel auswählen" : `${counts[cat.targetFace]}× ${cat.targetFace}er = ${score} Punkte`
      };
    }

    if (dice.length < 5) {
      return {
        score: null,
        valid: false,
        complete: false,
        message: `Noch ${5 - dice.length} Würfel wählen`
      };
    }

    const maxCount = Math.max(...counts.slice(1));
    const uniqueFaces = counts.slice(1).filter((c) => c > 0).length;

    switch (catId) {
      case "three_kind": {
        const ok = maxCount >= 3;
        return {
          score: ok ? sum : 0,
          valid: ok,
          complete: true,
          message: ok ? `Gültig! Summe aller Würfel: ${sum}` : "Kein Dreierpasch (wird mit 0 gestrichen)"
        };
      }
      case "four_kind": {
        const ok = maxCount >= 4;
        return {
          score: ok ? sum : 0,
          valid: ok,
          complete: true,
          message: ok ? `Gültig! Summe aller Würfel: ${sum}` : "Kein Viererpasch (wird mit 0 gestrichen)"
        };
      }
      case "full_house": {
        const has3 = counts.includes(3);
        const has2 = counts.includes(2);
        const ok = (has3 && has2) || maxCount === 5;
        return {
          score: ok ? 25 : 0,
          valid: ok,
          complete: true,
          message: ok ? "Gültiges Full House: 25 Punkte" : "Kein Full House (wird mit 0 gestrichen)"
        };
      }
      case "small_straight": {
        const hasSeq =
          (counts[1] && counts[2] && counts[3] && counts[4]) ||
          (counts[2] && counts[3] && counts[4] && counts[5]) ||
          (counts[3] && counts[4] && counts[5] && counts[6]);
        return {
          score: hasSeq ? 30 : 0,
          valid: Boolean(hasSeq),
          complete: true,
          message: hasSeq ? "Gültige Kleine Straße: 30 Punkte" : "Keine Kleine Straße (wird mit 0 gestrichen)"
        };
      }
      case "large_straight": {
        const ok =
          uniqueFaces === 5 &&
          ((counts[1] && counts[2] && counts[3] && counts[4] && counts[5]) ||
            (counts[2] && counts[3] && counts[4] && counts[5] && counts[6]));
        return {
          score: ok ? 40 : 0,
          valid: Boolean(ok),
          complete: true,
          message: ok ? "Gültige Große Straße: 40 Punkte" : "Keine Große Straße (wird mit 0 gestrichen)"
        };
      }
      case "kniffel": {
        const ok = maxCount === 5;
        return {
          score: ok ? 50 : 0,
          valid: ok,
          complete: true,
          message: ok ? "5 Gleiche! 50 Punkte" : "Keine 5 Gleichen (wird mit 0 gestrichen)"
        };
      }
      case "extra_kniffel": {
        const ok = maxCount === 5;
        return {
          score: ok ? 1 : 0,
          valid: ok,
          complete: true,
          message: ok ? "Zusatz-5-Gleiche! Anzahl: 1 (+50 Pkt.)" : "Keine 5 Gleichen (Anzahl: 0)"
        };
      }
      case "chance": {
        return {
          score: sum,
          valid: true,
          complete: true,
          message: `Summe aller 5 Würfel: ${sum}`
        };
      }
      default:
        return { score: 0, valid: false, complete: false, message: "" };
    }
  }

  // Rendering
  function render() {
    const columns = getColumns();
    const activeColIdx = getActiveColumnIndex();
    const isSingle = state.gameMode === "single";
    const totalsList = columns.map(getPlayerTotals);
    const maxScore = Math.max(...totalsList.map((t) => t.grandTotal));
    const anyScorePositive = maxScore > 0;
    const allFinished = totalsList.every((t) => t.filledCount === STANDARD_CATEGORIES.length);

    // Status strip
    const activeCol = columns[activeColIdx];
    const activeTotals = totalsList[activeColIdx];
    const turnLabelEl = document.querySelector(".turn-label");
    if (turnLabelEl) {
      turnLabelEl.textContent = isSingle ? "Einzelblatt:" : "Am Zug:";
    }
    activePlayerNameEl.textContent = isSingle
      ? `${state.players[0].name} · ${activeCol.name}`
      : activeCol.name;
    const currentRound = Math.min(STANDARD_CATEGORIES.length, activeTotals.filledCount + 1);
    roundBadgeEl.textContent = allFinished
      ? isSingle
        ? "Alle 6 Spiele beendet"
        : "Beendet"
      : `Runde ${currentRound} / ${STANDARD_CATEGORIES.length}`;
    playerCountBadgeEl.textContent = String(state.players.length);

    const btnToggleExtra = document.getElementById("btn-toggle-extra");
    if (btnToggleExtra) {
      btnToggleExtra.classList.toggle("is-on", state.enableExtraKniffel);
      btnToggleExtra.setAttribute("aria-pressed", String(state.enableExtraKniffel));
    }

    // Winner banner
    if (allFinished) {
      winnerBanner.classList.remove("hidden");
      const ranked = columns
        .map((c, idx) => ({ name: c.name, total: totalsList[idx].grandTotal }))
        .sort((a, b) => b.total - a.total);
      const topScore = ranked[0].total;
      const winners = ranked.filter((r) => r.total === topScore).map((r) => r.name);
      if (isSingle) {
        winnerSummary.textContent = `Alle 6 Spiele beendet! Bestes Ergebnis: ${winners.join(" & ")} mit ${topScore} Punkten.`;
      } else {
        winnerSummary.textContent =
          winners.length === 1
            ? `${winners[0]} gewinnt mit ${topScore} Punkten!`
            : `Unentschieden zwischen ${winners.join(" & ")} mit ${topScore} Punkten!`;
      }
      rankingList.innerHTML = ranked
        .map((r) => `<li><strong>${escapeHtml(r.name)}</strong>: ${r.total} Pkt.</li>`)
        .join("");
    } else {
      winnerBanner.classList.add("hidden");
    }

    // Table Header
    const headerTitle = isSingle ? "Dieses Spiel auswählen" : "Als aktiven Spieler wählen";
    const headerCells = columns
      .map((col, idx) => {
        const isActive = idx === activeColIdx;
        const isLeader = anyScorePositive && totalsList[idx].grandTotal === maxScore;
        const classes = ["col-player", isActive ? "is-active" : "", isLeader ? "is-leader" : ""]
          .filter(Boolean)
          .join(" ");
        return `
          <th class="${classes}" data-player-index="${idx}" title="${headerTitle}">
            <div class="player-header-inner">
              <span class="player-name">${escapeHtml(col.name)}</span>
              <span class="player-total-mini">${totalsList[idx].grandTotal} Pkt.</span>
            </div>
          </th>
        `;
      })
      .join("");

    scorecardHead.innerHTML = `
      <tr>
        <th class="col-category">Kategorie</th>
        ${headerCells}
      </tr>
    `;

    // Table Body
    const rows = [];
    rows.push(
      `<tr class="section-row"><td colspan="${columns.length + 1}">Oberer Teil · Bonus (+35) wenn jede Zahl 3× getroffen wird (63)</td></tr>`
    );

    for (const cat of CATEGORIES.filter((c) => c.section === "upper")) {
      rows.push(renderCategoryRow(cat));
    }

    // Upper summary rows
    rows.push(
      renderSummaryRow("Zwischensumme oben", (t) => `${t.upperSum}`),
      renderSummaryRow("Differenz zum Soll (je 3×)", (t) => {
        if (t.upperFilledCount === 0) return `–`;
        const d = formatDiff(t.upperDiffSum);
        return `<span class="diff-summary ${d.cls}">${d.text}</span>`;
      }),
      renderSummaryRow("Bonus (+35 ab 63 / je 3×)", (t) => {
        if (t.bonus > 0) {
          return `<span class="bonus-achieved">+35 ✓</span>`;
        }
        return `0 <span class="bonus-progress">(noch ${t.remainingToBonus})</span>`;
      }),
      renderSummaryRow("Gesamt oberer Teil", (t) => `${t.upperTotal}`)
    );

    rows.push(`<tr class="section-row"><td colspan="${columns.length + 1}">Unterer Teil</td></tr>`);

    for (const cat of CATEGORIES.filter((c) => c.section === "lower")) {
      if (cat.id === "extra_kniffel" && !state.enableExtraKniffel) continue;
      rows.push(renderCategoryRow(cat));
    }

    rows.push(renderSummaryRow("Gesamt unterer Teil", (t) => `${t.lowerSum}`));

    // Grand Total
    const grandCells = totalsList
      .map((t) => `<td><div class="summary-val">${t.grandTotal}</div></td>`)
      .join("");
    rows.push(`
      <tr class="grand-total-row">
        <td class="col-category">Endsumme</td>
        ${grandCells}
      </tr>
    `);

    if (isSingle) {
      const allGamesTotal = totalsList.reduce((sum, t) => sum + t.grandTotal, 0);
      rows.push(`
        <tr class="all-games-total-row">
          <td class="col-category">Gesamtsumme aller Spiele</td>
          <td colspan="${columns.length}">
            <div class="summary-val">${allGamesTotal} Punkte</div>
          </td>
        </tr>
      `);
    }

    scorecardBody.innerHTML = rows.join("");
  }

  function renderCategoryRow(cat) {
    const columns = getColumns();
    const activeColIdx = getActiveColumnIndex();
    const cells = columns
      .map((col, colIdx) => {
        const val = col.scores[cat.id];
        const dice = col.diceUsed?.[cat.id];
        const isActiveCol = colIdx === activeColIdx;
        const hasVal = typeof val === "number";
        const isScratched = hasVal && val === 0;
        const btnClasses = [
          "score-cell-btn",
          !hasVal ? "is-empty" : "",
          isScratched ? "is-scratched" : ""
        ]
          .filter(Boolean)
          .join(" ");

        let diffBadge = "";
        if (hasVal && cat.section === "upper") {
          const d = formatDiff(val - cat.targetFace * 3);
          diffBadge = `<span class="score-diff ${d.cls}" title="Differenz zum Soll (${cat.targetFace * 3})">${d.text}</span>`;
        }

        const displayVal = hasVal ? (cat.isCount && val > 0 ? `${val}×` : String(val)) : "";
        const diceNote =
          hasVal && cat.isCount && val > 0
            ? `<span class="score-dice-mini">+${val * cat.unitPoints} Pkt.</span>`
            : hasVal && Array.isArray(dice) && dice.length > 0
              ? `<span class="score-dice-mini">${dice.join("·")}</span>`
              : "";

        return `
          <td class="${isActiveCol ? "is-active-col" : ""}">
            <button
              type="button"
              class="${btnClasses}"
              data-player-index="${colIdx}"
              data-cat-id="${cat.id}"
              aria-label="${escapeHtml(col.name)} – ${cat.label}: ${hasVal ? val : "leer"}"
            >
              ${hasVal ? `<span class="score-main-row"><span class="score-val">${displayVal}</span>${diffBadge}</span>${diceNote}` : ""}
            </button>
          </td>
        `;
      })
      .join("");

    return `
      <tr>
        <td class="col-category">
          <div class="cat-title">
            <span class="cat-pip">${cat.pip}</span>
            <div>
              <span>${cat.label}</span>
              <span class="cat-sub">${cat.sub}</span>
            </div>
          </div>
        </td>
        ${cells}
      </tr>
    `;
  }

  function renderSummaryRow(label, formatter) {
    const totalsList = getColumns().map(getPlayerTotals);
    const cells = totalsList
      .map((t) => `<td><div class="summary-val">${formatter(t)}</div></td>`)
      .join("");
    return `
      <tr class="summary-row">
        <td class="col-category">${label}</td>
        ${cells}
      </tr>
    `;
  }

  // Score Modal Logic
  function openScoreModal(colIndex, catId) {
    const col = getColumns()[colIndex];
    const cat = CATEGORIES.find((c) => c.id === catId);
    if (!col || !cat) return;

    editingTarget = { playerIndex: colIndex, catId };
    const existingVal = col.scores[catId];
    const existingDice = col.diceUsed?.[catId];

    modalPlayerTag.textContent =
      state.gameMode === "single" ? `${state.players[0].name} · ${col.name}` : col.name;
    modalTitle.textContent = cat.label;
    modalDesc.textContent = cat.sub;

    selectedDice = Array.isArray(existingDice) ? [...existingDice] : [];
    directSumInput.value = typeof existingVal === "number" ? String(existingVal) : "";
    sumValidationHint.textContent = "";
    sumValidationHint.classList.remove("is-error");

    if (typeof existingVal === "number") {
      btnClearCell.classList.remove("hidden");
    } else {
      btnClearCell.classList.add("hidden");
    }

    const sumLabel = document.querySelector('label[for="direct-sum-input"]');
    if (sumLabel) {
      sumLabel.textContent = cat.isCount
        ? "Anzahl direkt eingeben (je +50 Pkt.):"
        : "Oder Punktzahl direkt eingeben:";
    }

    // Build quick presets for direct sum tab
    renderQuickPresets(cat);

    // Choose initial tab
    if (cat.isCount || (typeof existingVal === "number" && (!existingDice || existingDice.length === 0))) {
      setModalMode("sum");
    } else {
      setModalMode(state.lastInputMode || "dice");
    }

    renderDicePanel();
    scoreModal.classList.remove("hidden");
  }

  function closeScoreModal() {
    scoreModal.classList.add("hidden");
    editingTarget = null;
  }

  function setModalMode(mode) {
    modalMode = mode;
    state.lastInputMode = mode;
    saveState();

    const isDice = mode === "dice";
    tabDice.classList.toggle("active", isDice);
    tabDice.setAttribute("aria-selected", String(isDice));
    tabSum.classList.toggle("active", !isDice);
    tabSum.setAttribute("aria-selected", String(!isDice));

    panelDice.classList.toggle("hidden", !isDice);
    panelSum.classList.toggle("hidden", isDice);

    if (!isDice) {
      setTimeout(() => directSumInput.focus(), 40);
    }
    updateSaveButtonState();
  }

  function renderDicePanel() {
    diceFilledCount.textContent = String(selectedDice.length);

    // 5 slots
    const slotHtml = [];
    for (let i = 0; i < 5; i++) {
      const face = selectedDice[i];
      if (face) {
        slotHtml.push(
          `<button type="button" class="die-slot filled" data-slot-index="${i}" title="Würfel entfernen">${createDieSVG(face)}</button>`
        );
      } else {
        slotHtml.push(
          `<div class="die-slot" aria-hidden="true"><span class="die-slot-empty-num">${i + 1}</span></div>`
        );
      }
    }
    selectedDiceRow.innerHTML = slotHtml.join("");

    // 1..6 palette
    const isFull = selectedDice.length >= 5;
    const paletteHtml = [];
    for (let face = 1; face <= 6; face++) {
      paletteHtml.push(
        `<button type="button" class="die-pick-btn" data-face="${face}" ${isFull ? "disabled" : ""} aria-label="Würfel ${face} hinzufügen">${createDieSVG(face)}</button>`
      );
    }
    dicePalette.innerHTML = paletteHtml.join("");

    // Preview
    if (editingTarget) {
      const res = calculateScoreFromDice(editingTarget.catId, selectedDice);
      dicePreviewHint.textContent = res.message;
      if (res.score === null) {
        dicePreviewScore.textContent = "–";
        dicePreviewScore.classList.add("is-zero");
      } else {
        dicePreviewScore.textContent = String(res.score);
        dicePreviewScore.classList.toggle("is-zero", res.score === 0);
      }
    }

    updateSaveButtonState();
  }

  function renderQuickPresets(cat) {
    let presets = [];
    if (cat.section === "upper") {
      const n = cat.targetFace;
      presets = [0, n, 2 * n, 3 * n, 4 * n, 5 * n];
    } else if (cat.id === "extra_kniffel") {
      presets = [0, 1, 2, 3, 4, 5];
    } else if (typeof cat.fixedScore === "number") {
      presets = [cat.fixedScore, 0];
    } else {
      // three_kind, four_kind, chance
      presets = [10, 15, 18, 20, 22, 25, 28, 30];
    }

    quickPresetsContainer.classList.toggle("hidden", presets.length === 0);
    const currentVal = directSumInput.value !== "" ? Number(directSumInput.value) : null;

    quickPresets.innerHTML = presets
      .map((val) => {
        const selected = currentVal === val ? "selected" : "";
        return `<button type="button" class="preset-btn ${selected}" data-preset-val="${val}">${val}</button>`;
      })
      .join("");
  }

  function updateSaveButtonState() {
    if (!editingTarget) return;
    if (modalMode === "dice") {
      const res = calculateScoreFromDice(editingTarget.catId, selectedDice);
      btnSaveScore.disabled = !res.complete;
    } else {
      const raw = directSumInput.value.trim();
      const num = Number(raw);
      const valid = raw !== "" && Number.isInteger(num) && num >= 0 && num <= 500;
      btnSaveScore.disabled = !valid;
    }
  }

  function saveCurrentScore(overrideScore = null, overrideDice = null) {
    if (!editingTarget) return;
    const { playerIndex: colIndex, catId } = editingTarget;
    const columns = getColumns();
    const col = columns[colIndex];
    if (!col) return;

    let finalScore = overrideScore;
    let usedDice = overrideDice;

    if (finalScore === null) {
      if (modalMode === "dice") {
        const res = calculateScoreFromDice(catId, selectedDice);
        if (!res.complete || res.score === null) return;
        finalScore = res.score;
        usedDice = [...selectedDice].sort((a, b) => a - b);
      } else {
        const raw = directSumInput.value.trim();
        const num = Number(raw);
        if (raw === "" || !Number.isInteger(num) || num < 0 || num > 500) {
          sumValidationHint.textContent = "Bitte eine gültige ganze Zahl (0–500) eingeben.";
          sumValidationHint.classList.add("is-error");
          return;
        }
        finalScore = num;
        usedDice = [];
      }
    }

    const catObj = CATEGORIES.find((c) => c.id === catId);
    const isOptional = Boolean(catObj && catObj.optional);
    const wasEmpty = typeof col.scores[catId] !== "number";
    col.scores[catId] = finalScore;
    col.diceUsed[catId] = usedDice || [];

    if (!isOptional) {
      if (state.gameMode === "single") {
        state.activeGameIndex = colIndex;
        const colTotals = getPlayerTotals(col);
        if (colTotals.filledCount === STANDARD_CATEGORIES.length) {
          for (let offset = 1; offset <= columns.length; offset++) {
            const nextIdx = (colIndex + offset) % columns.length;
            if (getPlayerTotals(columns[nextIdx]).filledCount < STANDARD_CATEGORIES.length) {
              state.activeGameIndex = nextIdx;
              break;
            }
          }
        }
      } else if (wasEmpty && colIndex === state.activePlayerIndex && state.players.length > 1) {
        // Advance turn to next player if we just filled an empty cell for the active player
        for (let offset = 1; offset <= state.players.length; offset++) {
          const nextIdx = (state.activePlayerIndex + offset) % state.players.length;
          const nextTotals = getPlayerTotals(state.players[nextIdx]);
          if (nextTotals.filledCount < STANDARD_CATEGORIES.length) {
            state.activePlayerIndex = nextIdx;
            break;
          }
        }
      }
    }

    saveState();
    closeScoreModal();
    render();
  }

  function clearCurrentCell() {
    if (!editingTarget) return;
    const { playerIndex: colIndex, catId } = editingTarget;
    const col = getColumns()[colIndex];
    if (!col) return;
    delete col.scores[catId];
    delete col.diceUsed[catId];
    saveState();
    closeScoreModal();
    render();
  }

  // Player Management Modal
  function openPlayersModal() {
    renderPlayersModalList();
    playersModal.classList.remove("hidden");
  }

  function closePlayersModal() {
    playersModal.classList.add("hidden");
  }

  function renderPlayersModalList() {
    playersListEl.innerHTML = state.players
      .map((p, idx) => {
        const canRemove = state.players.length > MIN_PLAYERS;
        return `
          <div class="player-edit-row">
            <span class="player-num-badge">${idx + 1}</span>
            <input
              type="text"
              maxlength="20"
              value="${escapeHtml(p.name)}"
              data-player-input-idx="${idx}"
              placeholder="Spieler ${idx + 1}"
            />
            ${
              canRemove
                ? `<button type="button" class="icon-btn" data-remove-player-idx="${idx}" title="Spieler entfernen" aria-label="Spieler entfernen">🗑</button>`
                : ""
            }
          </div>
        `;
      })
      .join("");

    btnAddPlayer.disabled = state.players.length >= MAX_PLAYERS;
    btnAddPlayer.textContent =
      state.players.length >= MAX_PLAYERS
        ? `Maximal ${MAX_PLAYERS} Spieler erreicht`
        : `+ Spieler hinzufügen (${state.players.length}/${MAX_PLAYERS})`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Event Listeners
  scorecardHead.addEventListener("click", (e) => {
    const th = e.target.closest("th.col-player");
    if (!th) return;
    const idx = Number(th.dataset.playerIndex);
    const columns = getColumns();
    if (!Number.isNaN(idx) && idx >= 0 && idx < columns.length) {
      if (state.gameMode === "single") {
        state.activeGameIndex = idx;
      } else {
        state.activePlayerIndex = idx;
      }
      saveState();
      render();
    }
  });

  scorecardBody.addEventListener("click", (e) => {
    const btn = e.target.closest(".score-cell-btn");
    if (!btn) return;
    const playerIndex = Number(btn.dataset.playerIndex);
    const catId = btn.dataset.catId;
    openScoreModal(playerIndex, catId);
  });

  tabDice.addEventListener("click", () => setModalMode("dice"));
  tabSum.addEventListener("click", () => setModalMode("sum"));

  dicePalette.addEventListener("click", (e) => {
    const btn = e.target.closest(".die-pick-btn");
    if (!btn || selectedDice.length >= 5) return;
    const face = Number(btn.dataset.face);
    if (face >= 1 && face <= 6) {
      selectedDice.push(face);
      renderDicePanel();
    }
  });

  selectedDiceRow.addEventListener("click", (e) => {
    const slot = e.target.closest(".die-slot.filled");
    if (!slot) return;
    const idx = Number(slot.dataset.slotIndex);
    if (!Number.isNaN(idx)) {
      selectedDice.splice(idx, 1);
      renderDicePanel();
    }
  });

  document.getElementById("btn-clear-dice").addEventListener("click", () => {
    selectedDice = [];
    renderDicePanel();
  });

  quickPresets.addEventListener("click", (e) => {
    const btn = e.target.closest(".preset-btn");
    if (!btn) return;
    directSumInput.value = btn.dataset.presetVal;
    sumValidationHint.textContent = "";
    sumValidationHint.classList.remove("is-error");
    if (editingTarget) {
      const cat = CATEGORIES.find((c) => c.id === editingTarget.catId);
      if (cat) renderQuickPresets(cat);
    }
    updateSaveButtonState();
  });

  directSumInput.addEventListener("input", () => {
    sumValidationHint.textContent = "";
    sumValidationHint.classList.remove("is-error");
    if (editingTarget) {
      const cat = CATEGORIES.find((c) => c.id === editingTarget.catId);
      if (cat) renderQuickPresets(cat);
    }
    updateSaveButtonState();
  });

  directSumInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !btnSaveScore.disabled) {
      saveCurrentScore();
    }
  });

  document.getElementById("btn-scratch-zero").addEventListener("click", () => {
    saveCurrentScore(0, []);
  });

  btnSaveScore.addEventListener("click", () => saveCurrentScore());
  btnClearCell.addEventListener("click", clearCurrentCell);
  document.getElementById("btn-close-modal").addEventListener("click", closeScoreModal);
  document.getElementById("btn-cancel-modal").addEventListener("click", closeScoreModal);

  scoreModal.addEventListener("click", (e) => {
    if (e.target === scoreModal) closeScoreModal();
  });

  // Players Modal Listeners
  document.getElementById("btn-manage-players").addEventListener("click", openPlayersModal);
  document.getElementById("btn-close-players").addEventListener("click", closePlayersModal);
  document.getElementById("btn-save-players").addEventListener("click", closePlayersModal);
  playersModal.addEventListener("click", (e) => {
    if (e.target === playersModal) closePlayersModal();
  });

  playersListEl.addEventListener("input", (e) => {
    const input = e.target.closest("input[data-player-input-idx]");
    if (!input) return;
    const idx = Number(input.dataset.playerInputIdx);
    if (state.players[idx]) {
      state.players[idx].name = input.value.trim() || `Spieler ${idx + 1}`;
      saveState();
      render();
    }
  });

  playersListEl.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-remove-player-idx]");
    if (!btn || state.players.length <= MIN_PLAYERS) return;
    const idx = Number(btn.dataset.removePlayerIdx);
    state.players.splice(idx, 1);
    if (state.activePlayerIndex >= state.players.length) {
      state.activePlayerIndex = 0;
    }
    state.gameMode = state.players.length === 1 ? "single" : "multi";
    saveState();
    renderPlayersModalList();
    render();
  });

  btnAddPlayer.addEventListener("click", () => {
    if (state.players.length >= MAX_PLAYERS) return;
    const nextNum = state.players.length + 1;
    state.players.push({
      id: `p${Date.now()}`,
      name: `Spieler ${nextNum}`,
      scores: {},
      diceUsed: {}
    });
    state.gameMode = state.players.length === 1 ? "single" : "multi";
    saveState();
    renderPlayersModalList();
    render();
  });

  // Setup Modal (1 Player vs Multiple Players)
  const setupModal = document.getElementById("setup-modal");
  const setupOptSingle = document.getElementById("setup-opt-single");
  const setupOptMulti = document.getElementById("setup-opt-multi");
  const setupMultiCountWrap = document.getElementById("setup-multi-count-wrap");
  const setupCountRow = document.getElementById("setup-count-row");
  const setupPlayersInputs = document.getElementById("setup-players-inputs");
  const btnCloseSetup = document.getElementById("btn-close-setup");
  const btnCancelSetup = document.getElementById("btn-cancel-setup");
  const btnStartSetup = document.getElementById("btn-start-setup");

  let setupMode = "single"; // "single" | "multi"
  let setupMultiCount = 2;
  let setupAllowCancel = false;
  let setupNames = ["Spieler 1", "Spieler 2", "Spieler 3", "Spieler 4", "Spieler 5"];

  function openSetupModal(allowCancel) {
    setupAllowCancel = allowCancel;
    setupMode = state.gameMode === "multi" ? "multi" : "single";
    setupMultiCount = state.players.length > 1 ? state.players.length : 2;
    state.players.forEach((p, idx) => {
      if (p.name && p.name.trim()) setupNames[idx] = p.name.trim();
    });

    btnCloseSetup.classList.toggle("hidden", !allowCancel);
    btnCancelSetup.classList.toggle("hidden", !allowCancel);
    renderSetupModal();
    setupModal.classList.remove("hidden");
  }

  function closeSetupModal() {
    if (!setupAllowCancel) return;
    setupModal.classList.add("hidden");
  }

  function renderSetupModal() {
    const isSingle = setupMode === "single";
    setupOptSingle.classList.toggle("active", isSingle);
    setupOptSingle.setAttribute("aria-pressed", String(isSingle));
    setupOptMulti.classList.toggle("active", !isSingle);
    setupOptMulti.setAttribute("aria-pressed", String(!isSingle));

    setupMultiCountWrap.classList.toggle("hidden", isSingle);

    const countButtons = setupCountRow.querySelectorAll(".setup-count-btn");
    countButtons.forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.count) === setupMultiCount);
    });

    const targetCount = isSingle ? 1 : setupMultiCount;
    const rowsHtml = [];
    for (let i = 0; i < targetCount; i++) {
      const placeholder = isSingle ? "Dein Name (optional)" : `Spieler ${i + 1}`;
      const val = setupNames[i] || `Spieler ${i + 1}`;
      rowsHtml.push(`
        <div class="player-edit-row">
          <span class="player-num-badge">${i + 1}</span>
          <input
            type="text"
            maxlength="20"
            value="${escapeHtml(val)}"
            data-setup-name-idx="${i}"
            placeholder="${placeholder}"
          />
        </div>
      `);
    }
    setupPlayersInputs.innerHTML = rowsHtml.join("");
    btnStartSetup.textContent = isSingle ? "Einzelblatt starten" : `Spiel starten (${targetCount} Spieler)`;
  }

  setupOptSingle.addEventListener("click", () => {
    setupMode = "single";
    renderSetupModal();
  });

  setupOptMulti.addEventListener("click", () => {
    setupMode = "multi";
    renderSetupModal();
  });

  setupCountRow.addEventListener("click", (e) => {
    const btn = e.target.closest(".setup-count-btn");
    if (!btn) return;
    setupMultiCount = Number(btn.dataset.count);
    renderSetupModal();
  });

  setupPlayersInputs.addEventListener("input", (e) => {
    const input = e.target.closest("input[data-setup-name-idx]");
    if (!input) return;
    const idx = Number(input.dataset.setupNameIdx);
    setupNames[idx] = input.value;
  });

  btnStartSetup.addEventListener("click", () => {
    const isSingle = setupMode === "single";
    const targetCount = isSingle ? 1 : setupMultiCount;
    const newPlayers = [];
    for (let i = 0; i < targetCount; i++) {
      const rawName = (setupNames[i] || "").trim();
      newPlayers.push({
        id: `p${i + 1}_${Date.now()}`,
        name: rawName || `Spieler ${i + 1}`,
        scores: {},
        diceUsed: {}
      });
    }
    state.gameMode = isSingle ? "single" : "multi";
    state.players = newPlayers;
    state.singleGames = createSingleGames();
    state.activePlayerIndex = 0;
    state.activeGameIndex = 0;
    state.gameStarted = true;
    saveState();
    setupModal.classList.add("hidden");
    render();
  });

  btnCloseSetup.addEventListener("click", closeSetupModal);
  btnCancelSetup.addEventListener("click", closeSetupModal);
  setupModal.addEventListener("click", (e) => {
    if (e.target === setupModal && setupAllowCancel) closeSetupModal();
  });

  // New Game
  function startNewGame() {
    const hasAnyScores = getColumns().some((c) => Object.keys(c.scores).length > 0);
    if (hasAnyScores && !window.confirm("Alle aktuellen Punkte löschen und ein neues Spiel starten?")) {
      return;
    }
    openSetupModal(true);
  }

  document.getElementById("btn-new-game").addEventListener("click", startNewGame);
  document.getElementById("btn-play-again").addEventListener("click", startNewGame);

  // KI-Berater (3-Roll Assistant with Gemini API)
  const GEMINI_KEY_STORAGE = "joekniapp_gemini_key";
  const GEMINI_MODEL_STORAGE = "joekniapp_gemini_model";
  const GEMINI_MODELS_STORAGE = "joekniapp_gemini_models_v1";

  const aiModal = document.getElementById("ai-modal");
  const aiPlayerTag = document.getElementById("ai-player-tag");
  const aiSettingsPanel = document.getElementById("ai-settings-panel");
  const aiKeyStatus = document.getElementById("ai-key-status");
  const aiApiKeyInput = document.getElementById("ai-api-key-input");
  const aiModelSelect = document.getElementById("ai-model-select");
  const aiRollStepper = document.getElementById("ai-roll-stepper");
  const aiDiceFilledCount = document.getElementById("ai-dice-filled-count");
  const aiSelectedDiceRow = document.getElementById("ai-selected-dice-row");
  const aiDicePalette = document.getElementById("ai-dice-palette");
  const btnAiAnalyze = document.getElementById("btn-ai-analyze");
  const aiAdviceBox = document.getElementById("ai-advice-box");
  const aiAdviceLoading = document.getElementById("ai-advice-loading");
  const aiAdviceContent = document.getElementById("ai-advice-content");
  const aiSourceBadge = document.getElementById("ai-source-badge");
  const aiTargetHint = document.getElementById("ai-target-hint");
  const aiSuggestionsList = document.getElementById("ai-suggestions-list");
  const aiKeepSection = document.getElementById("ai-keep-section");
  const aiKeepChips = document.getElementById("ai-keep-chips");
  const btnAiNextRoll = document.getElementById("btn-ai-next-roll");
  const btnAiFinishEarly = document.getElementById("btn-ai-finish-early");
  const aiEntrySection = document.getElementById("ai-entry-section");
  const aiEntryOptions = document.getElementById("ai-entry-options");

  let aiRoll = 1; // 1 | 2 | 3
  let aiDice = [];
  let aiKeepMask = [false, false, false, false, false];
  let aiForceEntry = false;
  let aiTargetColIndex = 0;
  let currentAiSuggestions = [];
  let selectedSuggestionIndex = 0;

  function getGeminiApiKey() {
    try {
      return localStorage.getItem(GEMINI_KEY_STORAGE) || "";
    } catch {
      return "";
    }
  }

  function getGeminiModel() {
    try {
      return localStorage.getItem(GEMINI_MODEL_STORAGE) || "";
    } catch {
      return "";
    }
  }

  function getSavedGeminiModels() {
    try {
      const raw = localStorage.getItem(GEMINI_MODELS_STORAGE);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function renderGeminiModelOptions() {
    const models = getSavedGeminiModels();
    const current = getGeminiModel();
    if (models.length === 0) {
      aiModelSelect.innerHTML = `<option value="">Bitte API-Key speichern zum Laden…</option>`;
      return;
    }

    aiModelSelect.innerHTML = models
      .map((m) => `<option value="${escapeHtml(m.id)}">${escapeHtml(m.label)} (${escapeHtml(m.id)})</option>`)
      .join("");

    if (current && models.some((m) => m.id === current)) {
      aiModelSelect.value = current;
    } else {
      const preferred =
        models.find((m) => m.id.includes("flash") && !m.id.includes("tts") && !m.id.includes("image")) ||
        models.find((m) => m.id.includes("pro") && !m.id.includes("tts") && !m.id.includes("image")) ||
        models[0];
      if (preferred) {
        aiModelSelect.value = preferred.id;
        try {
          localStorage.setItem(GEMINI_MODEL_STORAGE, preferred.id);
        } catch {
          // Ignore
        }
      }
    }
  }

  async function loadGeminiModels(apiKey) {
    const key = (apiKey || getGeminiApiKey()).trim();
    if (!key) {
      renderGeminiModelOptions();
      return { ok: false, count: 0 };
    }

    aiKeyStatus.textContent = "Lade verfügbare Modelle…";
    aiKeyStatus.classList.remove("is-saved");

    try {
      const allModels = [];
      let pageToken = "";
      for (let page = 0; page < 5; page++) {
        const tokenParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : "";
        const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}&pageSize=100${tokenParam}`;
        const resp = await fetch(url);
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }
        const data = await resp.json();
        if (Array.isArray(data.models)) {
          allModels.push(...data.models);
        }
        if (!data.nextPageToken) break;
        pageToken = data.nextPageToken;
      }

      const filtered = allModels
        .filter((m) => {
          if (typeof m.name !== "string") return false;
          if (!Array.isArray(m.supportedGenerationMethods) || !m.supportedGenerationMethods.includes("generateContent")) {
            return false;
          }
          const lower = m.name.toLowerCase();
          if (!lower.includes("gemini")) return false;
          if (/(tts|image|audio|robotics|live|computer-use|embedding)/.test(lower)) return false;
          return true;
        })
        .map((m) => ({
          id: m.name.replace(/^models\//, ""),
          label: m.displayName || m.name.replace(/^models\//, "")
        }))
        .sort((a, b) => b.id.localeCompare(a.id));

      try {
        localStorage.setItem(GEMINI_MODELS_STORAGE, JSON.stringify(filtered));
      } catch {
        // Ignore
      }

      renderGeminiModelOptions();
      aiKeyStatus.textContent = `Key gespeichert · ${filtered.length} Modelle geladen ✓`;
      aiKeyStatus.classList.add("is-saved");
      return { ok: true, count: filtered.length };
    } catch (err) {
      aiKeyStatus.textContent = `Fehler beim Laden (${err.message})`;
      aiKeyStatus.classList.remove("is-saved");
      return { ok: false, count: 0 };
    }
  }

  function refreshAiKeyStatus() {
    const key = getGeminiApiKey();
    aiApiKeyInput.value = key;
    renderGeminiModelOptions();
    const models = getSavedGeminiModels();
    if (key) {
      aiKeyStatus.textContent =
        models.length > 0
          ? `API-Key gespeichert · ${models.length} Modelle ✓`
          : "API-Key gespeichert ✓";
      aiKeyStatus.classList.add("is-saved");
    } else {
      aiKeyStatus.textContent = "Kein Key (lokale Basis-Empfehlung aktiv)";
      aiKeyStatus.classList.remove("is-saved");
    }
  }

  function openAiModal() {
    const columns = getColumns();
    let colIdx = getActiveColumnIndex();
    if (getPlayerTotals(columns[colIdx]).filledCount === STANDARD_CATEGORIES.length) {
      const nextOpen = columns.findIndex((c) => getPlayerTotals(c).filledCount < STANDARD_CATEGORIES.length);
      if (nextOpen === -1) {
        window.alert("Alle Felder sind bereits ausgefüllt!");
        return;
      }
      colIdx = nextOpen;
    }

    aiTargetColIndex = colIdx;
    const col = columns[colIdx];
    aiPlayerTag.textContent =
      state.gameMode === "single" ? `${state.players[0].name} · ${col.name}` : col.name;

    aiRoll = 1;
    aiDice = [];
    aiKeepMask = [false, false, false, false, false];
    aiForceEntry = false;

    refreshAiKeyStatus();
    if (getGeminiApiKey() && getSavedGeminiModels().length === 0) {
      loadGeminiModels(getGeminiApiKey());
    }
    aiAdviceBox.classList.add("hidden");
    renderAiDiceAndStepper();
    aiModal.classList.remove("hidden");
  }

  function closeAiModal() {
    aiModal.classList.add("hidden");
  }

  function renderAiDiceAndStepper() {
    const stepBtns = aiRollStepper.querySelectorAll(".roll-step");
    stepBtns.forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.roll) === aiRoll);
    });

    aiDiceFilledCount.textContent = String(aiDice.length);

    const slotHtml = [];
    for (let i = 0; i < 5; i++) {
      const face = aiDice[i];
      if (face) {
        slotHtml.push(
          `<button type="button" class="die-slot filled" data-ai-slot="${i}" title="Würfel entfernen">${createDieSVG(face)}</button>`
        );
      } else {
        slotHtml.push(
          `<div class="die-slot" aria-hidden="true"><span class="die-slot-empty-num">${i + 1}</span></div>`
        );
      }
    }
    aiSelectedDiceRow.innerHTML = slotHtml.join("");

    const isFull = aiDice.length >= 5;
    const paletteHtml = [];
    for (let face = 1; face <= 6; face++) {
      paletteHtml.push(
        `<button type="button" class="die-pick-btn" data-ai-face="${face}" ${isFull ? "disabled" : ""} aria-label="Würfel ${face} hinzufügen">${createDieSVG(face)}</button>`
      );
    }
    aiDicePalette.innerHTML = paletteHtml.join("");

    btnAiAnalyze.disabled = aiDice.length !== 5;
    btnAiAnalyze.textContent =
      aiRoll === 3
        ? "✨ 3. Wurf auswerten & Optionen anzeigen"
        : `✨ KI-Empfehlung für ${aiRoll}. Wurf holen`;
  }

  function getOpenCategoriesWithScores(col, dice) {
    return STANDARD_CATEGORIES.filter((cat) => typeof col.scores[cat.id] !== "number").map((cat) => {
      const res = calculateScoreFromDice(cat.id, dice);
      return {
        cat,
        score: res.score ?? 0,
        valid: res.valid
      };
    });
  }

  function rankEntryOption(opt, totals) {
    const { cat, score } = opt;
    // Chance is strictly the last resort
    if (cat.id === "chance") {
      return score > 0 ? -50 + score * 0.1 : -500;
    }
    if (score === 0) {
      // If we must scratch (0), prefer scratching low-impact fields first
      const scratchPriority = {
        ones: -10,
        twos: -15,
        kniffel: -20,
        large_straight: -25,
        four_kind: -30,
        threes: -35,
        small_straight: -40,
        full_house: -45,
        three_kind: -50,
        fours: -55,
        fives: -60,
        sixes: -65
      };
      return scratchPriority[cat.id] ?? -40;
    }

    let weight = score;
    if (cat.section === "upper") {
      const target = cat.targetFace * 3;
      if (totals.bonus === 0) {
        if (score >= target) {
          weight += 32; // Strong bonus boost when hitting 3x or more
        } else if (score >= cat.targetFace * 2 && cat.targetFace >= 4) {
          weight += 10;
        }
      } else {
        weight += 4;
      }
    }
    return weight;
  }

  function computeLocalAiAdvice(col, dice, roll, openOptions) {
    const counts = [0, 0, 0, 0, 0, 0, 0];
    dice.forEach((d) => counts[d]++);
    const totals = getPlayerTotals(col);
    const openMap = new Map(openOptions.map((o) => [o.cat.id, o]));

    const rankedEntries = [...openOptions].sort(
      (a, b) => rankEntryOption(b, totals) - rankEntryOption(a, totals)
    );

    if (roll === 3 || aiForceEntry) {
      const top3 = rankedEntries.slice(0, 3).map((opt) => {
        let reason = "";
        if (opt.cat.id === "chance") {
          reason = `Notlösung (Chance): ${opt.score} Punkte, da keine andere offene Kategorie besser passt.`;
        } else if (opt.score === 0) {
          reason = `Keine passende Kombination – ${opt.cat.label} mit 0 Punkten streichen.`;
        } else if (opt.cat.section === "upper" && totals.bonus === 0) {
          const diff = opt.score - opt.cat.targetFace * 3;
          reason =
            diff >= 0
              ? `Sehr gut für den Bonus (+35): ${opt.score} Pkt. (${diff >= 0 ? `+${diff}` : diff} zum 3×-Soll).`
              : `Zählt für den oberen Bonus (${opt.score} Pkt., ${diff} zum 3×-Soll).`;
        } else {
          reason = `${opt.cat.label} bringt sichere ${opt.score} Punkte.`;
        }
        return {
          keepIndices: [0, 1, 2, 3, 4],
          recommendedCategoryId: opt.cat.id,
          targetHint: `${opt.cat.label} (${opt.score} Pkt.)`,
          reason
        };
      });

      return {
        source: "Lokale Empfehlung",
        suggestions: top3
      };
    }

    // Roll 1 or 2: build candidate keep strategies (never target Chance!)
    const candidates = [];
    const bestEntryFallback = rankedEntries[0]?.cat.id || openOptions[0].cat.id;

    // 1) Immediate strong lower hand already complete
    for (const id of ["kniffel", "large_straight", "full_house", "small_straight"]) {
      const opt = openMap.get(id);
      if (opt && opt.score > 0) {
        candidates.push({
          priority: opt.score + 55,
          keepIndices: [0, 1, 2, 3, 4],
          recommendedCategoryId: id,
          targetHint: `${opt.cat.label} (${opt.score} Pkt.)`,
          reason: `Bereits komplett: ${opt.cat.label} bringt ${opt.score} Punkte! Alle 5 behalten oder direkt eintragen.`
        });
      }
    }

    // 2) Upper-section Bonus targets (very high priority when bonus === 0)
    const upperCats = CATEGORIES.filter((c) => c.section === "upper" && openMap.has(c.id));
    for (const cat of upperCats) {
      const f = cat.targetFace;
      const cnt = counts[f];
      if (cnt === 0) continue;
      const keepIndices = [];
      dice.forEach((d, idx) => {
        if (d === f) keepIndices.push(idx);
      });
      const bonusBoost = totals.bonus === 0 ? 30 : 5;
      const priority = cnt * 22 + f * 3 + (cnt >= 2 ? bonusBoost : 0);
      candidates.push({
        priority,
        keepIndices,
        recommendedCategoryId: cat.id,
        targetHint: `${cat.label} sammeln (${cnt}× ${f}er · Bonus-Fokus)`,
        reason:
          totals.bonus === 0
            ? `${cnt}× ${f}er behalten für den 63er-Bonus (+35 Pkt.) und ${5 - cnt} Würfel neu werfen.`
            : `${cnt}× ${f}er behalten und auf weitere ${f}er oder einen Pasch würfeln.`
      });
    }

    // 3) Full House: ONLY suggest rolling for Full House when 2x2 equal dice exist!
    const pairs = [];
    for (let f = 6; f >= 1; f--) {
      if (counts[f] === 2) pairs.push(f);
    }
    if (openMap.has("full_house") && pairs.length === 2) {
      const keepIndices = [];
      dice.forEach((d, idx) => {
        if (d === pairs[0] || d === pairs[1]) keepIndices.push(idx);
      });
      candidates.push({
        priority: 72,
        keepIndices,
        recommendedCategoryId: "full_house",
        targetHint: `Full House (2×2: ${pairs[0]}er & ${pairs[1]}er)`,
        reason: `2×2 gleiche Würfel (${pairs[0]}er & ${pairs[1]}er) behalten und 1 Würfel auf Full House (25 Pkt.) nachwerfen.`
      });
    }

    // 4) Straight attempts (3 or 4 consecutive unique faces)
    if (openMap.has("large_straight") || openMap.has("small_straight")) {
      const straightWindows = [
        [1, 2, 3, 4, 5],
        [2, 3, 4, 5, 6],
        [1, 2, 3, 4],
        [2, 3, 4, 5],
        [3, 4, 5, 6]
      ];
      let bestStraightKeep = [];
      for (const win of straightWindows) {
        const hitFaces = win.filter((f) => counts[f] > 0);
        if (hitFaces.length >= 3 && hitFaces.length > bestStraightKeep.length) {
          bestStraightKeep = hitFaces;
        }
      }
      if (bestStraightKeep.length >= 3) {
        const usedFaces = new Set();
        const keepIndices = [];
        dice.forEach((d, idx) => {
          if (bestStraightKeep.includes(d) && !usedFaces.has(d)) {
            usedFaces.add(d);
            keepIndices.push(idx);
          }
        });
        const is4 = bestStraightKeep.length === 4;
        const targetId = openMap.has("large_straight") ? "large_straight" : "small_straight";
        candidates.push({
          priority: is4 ? 68 : 42,
          keepIndices,
          recommendedCategoryId: targetId,
          targetHint: is4 ? `Straße (4 in Folge behalten)` : `Straße (${bestStraightKeep.join("-")} behalten)`,
          reason: `${bestStraightKeep.length} passende Straßen-Würfel (${bestStraightKeep.join(", ")}) behalten für Kleine/Große Straße.`
        });
      }
    }

    // 5) Pasch (3x / 4x / 5 Gleiche) for faces whose upper category might already be closed
    if (openMap.has("three_kind") || openMap.has("four_kind") || openMap.has("kniffel")) {
      for (let f = 6; f >= 1; f--) {
        if (counts[f] >= 2) {
          const keepIndices = [];
          dice.forEach((d, idx) => {
            if (d === f) keepIndices.push(idx);
          });
          const targetId = openMap.has("four_kind")
            ? "four_kind"
            : openMap.has("three_kind")
              ? "three_kind"
              : "kniffel";
          candidates.push({
            priority: counts[f] * 18 + f * 2,
            keepIndices,
            recommendedCategoryId: targetId,
            targetHint: `Pasch / 5 Gleiche mit ${f}ern`,
            reason: `${counts[f]}× ${f}er behalten für Dreier-/Viererpasch oder 5 Gleiche.`
          });
        }
      }
    }

    // Sort & deduplicate by keepIndices signature
    candidates.sort((a, b) => b.priority - a.priority);
    const uniqueSuggestions = [];
    const seenKeys = new Set();
    for (const c of candidates) {
      const key = c.keepIndices.join(",");
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      uniqueSuggestions.push({
        keepIndices: c.keepIndices,
        recommendedCategoryId: c.recommendedCategoryId,
        targetHint: c.targetHint,
        reason: c.reason
      });
      if (uniqueSuggestions.length === 3) break;
    }

    // Pad up to 3 suggestions if needed
    if (uniqueSuggestions.length === 0) {
      uniqueSuggestions.push({
        keepIndices: [],
        recommendedCategoryId: bestEntryFallback,
        targetHint: "Alle 5 neu würfeln",
        reason: "Kein starkes Muster – alle 5 Würfel neu werfen (Chance bleibt als letzter Ausweg)."
      });
    }
    while (uniqueSuggestions.length < 3) {
      const idx = uniqueSuggestions.length;
      if (idx === 1 && !seenKeys.has("")) {
        seenKeys.add("");
        uniqueSuggestions.push({
          keepIndices: [],
          recommendedCategoryId: bestEntryFallback,
          targetHint: "Alle 5 neu würfeln",
          reason: "Alternativ komplett neu würfeln für eine bessere Bonus- oder Straßen-Chance."
        });
      } else {
        const highFace = [...dice].sort((a, b) => b - a)[0];
        const highIdx = dice.indexOf(highFace);
        const key = String(highIdx);
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          uniqueSuggestions.push({
            keepIndices: [highIdx],
            recommendedCategoryId: bestEntryFallback,
            targetHint: `Höchsten Würfel (${highFace}) behalten`,
            reason: `Nur die ${highFace} behalten und die anderen 4 Würfel neu werfen.`
          });
        } else {
          break;
        }
      }
    }

    return {
      source: "Lokale Empfehlung",
      suggestions: uniqueSuggestions
    };
  }

  async function fetchGeminiAdvice(col, dice, roll, openOptions) {
    const apiKey = getGeminiApiKey().trim();
    if (!apiKey) {
      return computeLocalAiAdvice(col, dice, roll, openOptions);
    }

    let model = getGeminiModel();
    if (!model) {
      await loadGeminiModels(apiKey);
      model = getGeminiModel();
    }
    if (!model) {
      return computeLocalAiAdvice(col, dice, roll, openOptions);
    }

    const totals = getPlayerTotals(col);
    const openSummary = openOptions
      .map((o) => `- ${o.cat.id} (${o.cat.label}): aktuell ${o.score} Punkte`)
      .join("\n");

    const prompt = [
      `Du bist ein erfahrener Würfelspiel-Stratege (5 Würfel, klassische Regeln wie Kniffel/Yahtzee).`,
      `Aktueller Wurf: ${roll} von 3.`,
      `Aktuelle 5 Würfel (Indizes 0 bis 4): ${JSON.stringify(dice)}.`,
      `Oberer Teil Zwischensumme: ${totals.upperSum} (Bonus +35 ab 63, noch ${totals.remainingToBonus} Punkte nötig, Differenz zum 3x-Soll: ${totals.upperDiffSum}).`,
      `Noch offene Kategorien und ihre aktuelle Punktzahl bei diesen 5 Würfeln:`,
      openSummary,
      ``,
      `STRIKTE STRATEGIE-REGELN:`,
      `1. BONUS HAT SEHR HOHE PRIORITÄT: Wenn der 63er-Bonus (+35) noch offen ist, bevorzuge stark das Sammeln und Eintragen offener Zahlen im oberen Teil (ones..sixes).`,
      `2. CHANCE IST DER LETZTE AUSWEG: Es muss immer zuerst probiert werden, alle anderen offenen Felder zu füllen. Empfiehl "chance" niemals als Ziel in Wurf 1/2 und in Wurf 3 nur dann, wenn keine andere offene Kategorie sinnvoll befüllt werden kann.`,
      `3. FULL HOUSE REGEL: Schlage bei Wurf 1 oder 2 NUR DANN vor auf "full_house" zu würfeln, wenn bereits 2x2 gleiche Würfel (zwei Paare) vorliegen (oder Full House schon komplett ist).`,
      `4. Liefere GENAU 3 unterschiedliche, nach Qualität sortierte Vorschläge (1. = beste Empfehlung, 2. = Alternative, 3. = weitere Option).`,
      ``,
      roll < 3 && !aiForceEntry
        ? `Gib für jeden der 3 Vorschläge an, welche Würfel-Indizes (0..4) behalten werden sollen.`
        : `Es ist der finale Wurf. Gib 3 unterschiedliche offene Kategorie-Empfehlungen (recommendedCategoryId) zum Eintragen.`,
      `Antworte ausschließlich als JSON-Objekt mit dem Feld "suggestions" (Array mit 3 Objekten), jedes Objekt hat:`,
      `- "keepIndices": Array von Indizes (0..4) aus dem aktuellen Würfel-Array`,
      `- "recommendedCategoryId": String (eine der offenen Kategorie-IDs)`,
      `- "targetHint": Kurzer Titel (max 45 Zeichen), z. B. "Vierer sammeln (Bonus)"`,
      `- "reason": Kurze Begründung auf Deutsch (1 Satz).`
    ].join("\n");

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2
          }
        })
      });

      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const data = await resp.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      const cleanedText = rawText
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "");
      const parsed = JSON.parse(cleanedText);

      const validOpenIds = new Set(openOptions.map((o) => o.cat.id));
      const rawSuggestions = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.suggestions)
          ? parsed.suggestions
          : [];
      const suggestions = rawSuggestions.slice(0, 3).map((s) => ({
        keepIndices: Array.isArray(s.keepIndices)
          ? s.keepIndices.filter((i) => Number.isInteger(i) && i >= 0 && i < 5)
          : [],
        recommendedCategoryId: validOpenIds.has(s.recommendedCategoryId)
          ? s.recommendedCategoryId
          : openOptions[0].cat.id,
        targetHint: typeof s.targetHint === "string" ? s.targetHint : "",
        reason: typeof s.reason === "string" ? s.reason : "Empfehlung berechnet."
      }));

      if (suggestions.length === 0) {
        throw new Error("Keine Vorschläge erhalten");
      }

      return {
        source: `Gemini · ${model}`,
        suggestions
      };
    } catch (err) {
      const fallback = computeLocalAiAdvice(col, dice, roll, openOptions);
      fallback.source = "Lokale Empfehlung (API-Fallback)";
      if (fallback.suggestions[0]) {
        fallback.suggestions[0].reason += ` (Gemini-Fehler: ${err.message})`;
      }
      return fallback;
    }
  }

  function applySuggestionKeep(idx) {
    selectedSuggestionIndex = idx;
    const suggestion = currentAiSuggestions[idx];
    if (!suggestion) return;
    aiKeepMask = [false, false, false, false, false];
    suggestion.keepIndices.forEach((dieIdx) => {
      if (dieIdx >= 0 && dieIdx < 5) aiKeepMask[dieIdx] = true;
    });
    renderAiSuggestionsList();
    renderAiKeepChips();
  }

  function renderAiSuggestionsList() {
    aiSuggestionsList.innerHTML = currentAiSuggestions
      .map((s, idx) => {
        const isSel = idx === selectedSuggestionIndex;
        const keptFaces = s.keepIndices.map((i) => aiDice[i]).filter(Boolean);
        const keepText =
          keptFaces.length === 5
            ? "Alle 5 behalten"
            : keptFaces.length === 0
              ? "Alle neu"
              : `Behalten: ${keptFaces.join("·")}`;
        const badge = idx === 0 ? "✨ 1. Empfehlung" : `${idx + 1}. Vorschlag`;
        return `
          <button type="button" class="ai-suggestion-card ${isSel ? "is-selected" : ""}" data-suggestion-idx="${idx}">
            <div class="ai-suggestion-top">
              <span class="ai-suggestion-title">
                <span class="ai-rec-pill">${badge}</span>
                <span>${escapeHtml(s.targetHint)}</span>
              </span>
              <span class="ai-suggestion-keep">${keepText}</span>
            </div>
            <span class="ai-suggestion-reason">${escapeHtml(s.reason)}</span>
          </button>
        `;
      })
      .join("");
  }

  function renderAiKeepChips() {
    aiKeepChips.innerHTML = aiDice
      .map((face, idx) => {
        const keep = aiKeepMask[idx];
        return `
          <button type="button" class="ai-keep-chip ${keep ? "is-keep" : "is-reroll"}" data-keep-idx="${idx}">
            ${createDieSVG(face)}
            <span class="ai-keep-chip-tag">${keep ? "Behalten" : "Neu"}</span>
          </button>
        `;
      })
      .join("");

    const keptCount = aiKeepMask.filter(Boolean).length;
    const nextRollNum = Math.min(3, aiRoll + 1);
    btnAiNextRoll.textContent =
      keptCount === 5
        ? `Alle 5 behalten → ${nextRollNum}. Wurf`
        : `${keptCount} behalten → ${nextRollNum}. Wurf`;
  }

  function renderAiEntryOptions(openOptions, suggestions) {
    const recRankMap = new Map();
    suggestions.forEach((s, idx) => {
      if (!recRankMap.has(s.recommendedCategoryId)) {
        recRankMap.set(s.recommendedCategoryId, { rank: idx + 1, reason: s.reason });
      }
    });

    const sorted = [...openOptions].sort((a, b) => {
      const aRec = recRankMap.get(a.cat.id);
      const bRec = recRankMap.get(b.cat.id);
      if (aRec && bRec) return aRec.rank - bRec.rank;
      if (aRec) return -1;
      if (bRec) return 1;
      if (a.cat.id === "chance" && b.cat.id !== "chance") return 1;
      if (b.cat.id === "chance" && a.cat.id !== "chance") return -1;
      return b.score - a.score;
    });

    aiEntryOptions.innerHTML = sorted
      .map(({ cat, score }) => {
        const rec = recRankMap.get(cat.id);
        const isTop = rec && rec.rank === 1;
        const scoreText = score === 0 ? "0 (Streichen)" : `${score} Pkt.`;
        const pill = rec
          ? `<span class="ai-rec-pill">${rec.rank === 1 ? "✨ 1. Empfehlung" : `${rec.rank}. Vorschlag`}</span>`
          : "";
        const subText = rec ? rec.reason : cat.sub;
        return `
          <button type="button" class="ai-entry-btn ${isTop ? "is-recommended" : ""}" data-entry-cat-id="${cat.id}" data-entry-score="${score}">
            <div class="ai-entry-left">
              <span class="ai-entry-title">
                <span>${cat.label}</span>
                ${pill}
              </span>
              <span class="ai-entry-sub">${escapeHtml(subText)}</span>
            </div>
            <span class="ai-entry-score ${score === 0 ? "is-zero" : ""}">${scoreText}</span>
          </button>
        `;
      })
      .join("");
  }

  async function runAiAnalysis() {
    if (aiDice.length !== 5) return;
    const col = getColumns()[aiTargetColIndex];
    if (!col) return;

    const openOptions = getOpenCategoriesWithScores(col, aiDice);
    if (openOptions.length === 0) return;

    aiAdviceBox.classList.remove("hidden");
    aiAdviceLoading.classList.remove("hidden");
    aiAdviceContent.classList.add("hidden");

    const advice = await fetchGeminiAdvice(col, aiDice, aiRoll, openOptions);

    aiAdviceLoading.classList.add("hidden");
    aiAdviceContent.classList.remove("hidden");

    currentAiSuggestions = advice.suggestions || [];
    selectedSuggestionIndex = 0;

    aiSourceBadge.textContent = advice.source;
    aiTargetHint.textContent = `${currentAiSuggestions.length} Vorschläge`;

    const showEntry = aiRoll === 3 || aiForceEntry;
    if (showEntry) {
      aiKeepSection.classList.add("hidden");
      aiEntrySection.classList.remove("hidden");
      renderAiEntryOptions(openOptions, currentAiSuggestions);
    } else {
      aiEntrySection.classList.add("hidden");
      aiKeepSection.classList.remove("hidden");
      applySuggestionKeep(0);
    }
  }

  // KI-Berater Event Listeners
  document.getElementById("btn-ai-advisor").addEventListener("click", openAiModal);
  document.getElementById("btn-close-ai").addEventListener("click", closeAiModal);
  document.getElementById("btn-cancel-ai").addEventListener("click", closeAiModal);
  aiModal.addEventListener("click", (e) => {
    if (e.target === aiModal) closeAiModal();
  });

  aiSuggestionsList.addEventListener("click", (e) => {
    const card = e.target.closest(".ai-suggestion-card");
    if (!card) return;
    const idx = Number(card.dataset.suggestionIdx);
    if (!Number.isNaN(idx)) {
      applySuggestionKeep(idx);
    }
  });

  document.getElementById("btn-ai-settings").addEventListener("click", () => {
    aiSettingsPanel.classList.toggle("hidden");
  });

  document.getElementById("btn-save-ai-key").addEventListener("click", async () => {
    const key = aiApiKeyInput.value.trim();
    try {
      localStorage.setItem(GEMINI_KEY_STORAGE, key);
      if (aiModelSelect.value) {
        localStorage.setItem(GEMINI_MODEL_STORAGE, aiModelSelect.value);
      }
    } catch {
      // Ignore storage errors
    }
    if (key) {
      const res = await loadGeminiModels(key);
      if (res.ok) {
        aiSettingsPanel.classList.add("hidden");
      }
    } else {
      refreshAiKeyStatus();
    }
  });

  document.getElementById("btn-refresh-models").addEventListener("click", async () => {
    const key = aiApiKeyInput.value.trim() || getGeminiApiKey();
    if (!key) {
      aiKeyStatus.textContent = "Bitte zuerst API-Key eingeben";
      return;
    }
    await loadGeminiModels(key);
  });

  aiModelSelect.addEventListener("change", () => {
    try {
      localStorage.setItem(GEMINI_MODEL_STORAGE, aiModelSelect.value);
    } catch {
      // Ignore storage errors
    }
  });

  document.getElementById("btn-clear-ai-key").addEventListener("click", () => {
    try {
      localStorage.removeItem(GEMINI_KEY_STORAGE);
      localStorage.removeItem(GEMINI_MODELS_STORAGE);
      localStorage.removeItem(GEMINI_MODEL_STORAGE);
    } catch {
      // Ignore storage errors
    }
    refreshAiKeyStatus();
  });

  aiRollStepper.addEventListener("click", (e) => {
    const btn = e.target.closest(".roll-step");
    if (!btn) return;
    aiRoll = Number(btn.dataset.roll);
    aiForceEntry = false;
    aiAdviceBox.classList.add("hidden");
    renderAiDiceAndStepper();
  });

  aiDicePalette.addEventListener("click", (e) => {
    const btn = e.target.closest(".die-pick-btn");
    if (!btn || aiDice.length >= 5) return;
    const face = Number(btn.dataset.aiFace);
    if (face >= 1 && face <= 6) {
      aiDice.push(face);
      renderAiDiceAndStepper();
    }
  });

  aiSelectedDiceRow.addEventListener("click", (e) => {
    const slot = e.target.closest(".die-slot.filled");
    if (!slot) return;
    const idx = Number(slot.dataset.aiSlot);
    if (!Number.isNaN(idx)) {
      aiDice.splice(idx, 1);
      aiAdviceBox.classList.add("hidden");
      renderAiDiceAndStepper();
    }
  });

  document.getElementById("btn-ai-clear-dice").addEventListener("click", () => {
    aiDice = [];
    aiAdviceBox.classList.add("hidden");
    renderAiDiceAndStepper();
  });

  btnAiAnalyze.addEventListener("click", () => {
    aiForceEntry = false;
    runAiAnalysis();
  });

  aiKeepChips.addEventListener("click", (e) => {
    const chip = e.target.closest(".ai-keep-chip");
    if (!chip) return;
    const idx = Number(chip.dataset.keepIdx);
    aiKeepMask[idx] = !aiKeepMask[idx];
    renderAiKeepChips();
  });

  btnAiNextRoll.addEventListener("click", () => {
    const keptDice = aiDice.filter((_, idx) => aiKeepMask[idx]);
    aiDice = keptDice;
    aiRoll = Math.min(3, aiRoll + 1);
    aiForceEntry = false;
    aiAdviceBox.classList.add("hidden");
    renderAiDiceAndStepper();
  });

  btnAiFinishEarly.addEventListener("click", () => {
    const col = getColumns()[aiTargetColIndex];
    if (!col || aiDice.length !== 5) return;
    aiForceEntry = true;
    runAiAnalysis();
  });

  aiEntryOptions.addEventListener("click", (e) => {
    const btn = e.target.closest(".ai-entry-btn");
    if (!btn) return;
    const catId = btn.dataset.entryCatId;
    const score = Number(btn.dataset.entryScore);
    const columns = getColumns();
    const col = columns[aiTargetColIndex];
    if (!col || !catId || Number.isNaN(score)) return;

    col.scores[catId] = score;
    col.diceUsed[catId] = [...aiDice].sort((a, b) => a - b);

    if (state.gameMode === "single") {
      state.activeGameIndex = aiTargetColIndex;
      if (getPlayerTotals(col).filledCount === STANDARD_CATEGORIES.length) {
        for (let offset = 1; offset <= columns.length; offset++) {
          const nextIdx = (aiTargetColIndex + offset) % columns.length;
          if (getPlayerTotals(columns[nextIdx]).filledCount < STANDARD_CATEGORIES.length) {
            state.activeGameIndex = nextIdx;
            break;
          }
        }
      }
    } else if (aiTargetColIndex === state.activePlayerIndex && state.players.length > 1) {
      for (let offset = 1; offset <= state.players.length; offset++) {
        const nextIdx = (state.activePlayerIndex + offset) % state.players.length;
        if (getPlayerTotals(state.players[nextIdx]).filledCount < STANDARD_CATEGORIES.length) {
          state.activePlayerIndex = nextIdx;
          break;
        }
      }
    }

    saveState();
    closeAiModal();
    render();
  });

  // Impressum Modal
  const impressumModal = document.getElementById("impressum-modal");
  function openImpressumModal() {
    impressumModal.classList.remove("hidden");
  }
  function closeImpressumModal() {
    impressumModal.classList.add("hidden");
  }
  document.getElementById("btn-open-impressum").addEventListener("click", openImpressumModal);
  document.getElementById("btn-close-impressum").addEventListener("click", closeImpressumModal);
  document.getElementById("btn-ok-impressum").addEventListener("click", closeImpressumModal);
  impressumModal.addEventListener("click", (e) => {
    if (e.target === impressumModal) closeImpressumModal();
  });

  // Escape key closes open modals
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!scoreModal.classList.contains("hidden")) closeScoreModal();
      if (!playersModal.classList.contains("hidden")) closePlayersModal();
      if (!setupModal.classList.contains("hidden") && setupAllowCancel) closeSetupModal();
      if (!aiModal.classList.contains("hidden")) closeAiModal();
      if (!impressumModal.classList.contains("hidden")) closeImpressumModal();
    }
  });

  // Initial render
  render();
  if (!state.gameStarted) {
    openSetupModal(false);
  }

  const btnToggleExtraEl = document.getElementById("btn-toggle-extra");
  if (btnToggleExtraEl) {
    btnToggleExtraEl.addEventListener("click", () => {
      state.enableExtraKniffel = !state.enableExtraKniffel;
      saveState();
      render();
    });
  }

  // Register Service Worker for PWA installability & offline support
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker
      .register("./sw.js")
      .then((reg) => reg.update())
      .catch(() => {
        // Ignore registration errors on file:// or unsupported contexts
      });
  }
})();
