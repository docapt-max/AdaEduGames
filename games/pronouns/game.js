// Pronouns Game — AdaEduGames
// Level 1: Display scene illustration + sentence, child taps all pronoun(s) and submits (10 rounds)

const TOTAL_ROUNDS = 10;

// Target pronouns: I, me, my, mine, You, yours, He, his, She, her, hers, We, our, ours, They, theirs
const PRONOUN_WORDS = new Set([
  'i', 'me', 'my', 'mine',
  'you', 'yours',
  'he', 'his',
  'she', 'her', 'hers',
  'we', 'our', 'ours',
  'they', 'theirs'
]);

// All 23 paired picture & sentence items from Material_pronounGame
const PRONOUN_SCENES = [
  {
    image: 'images/iHaveABicycleTheBicycleIsMine.webp',
    sentence: 'I have a cycle. The cycle is mine.'
  },
  {
    image: 'images/youHaveABicycleTheBicycleIsYours.webp',
    sentence: 'You have a cycle. The cycle is yours.'
  },
  {
    image: 'images/heHasABicycleTheBicycleIsHis.webp',
    sentence: 'He has a cycle. The cycle is his.'
  },
  {
    image: 'images/weHaveABicycleTheseBicyclesAreOurs.webp',
    sentence: 'We have a cycle. These cycles are ours.'
  },
  {
    image: 'images/theyHaveABicycleTheseBicyclesAreTheirs.webp',
    sentence: 'They have a cycle. These cycles are theirs.'
  },
  {
    image: 'images/hisHairWasLongerThanHers.webp',
    sentence: 'His hair was longer than hers.'
  },
  {
    image: 'images/theGreenGlovesAreMine.png',
    sentence: 'The green gloves are mine.'
  },
  {
    image: 'images/theRedHatIsHers.png',
    sentence: 'The red hat is hers.'
  },
  {
    image: 'images/sheIsAFriendOfOurs.webp',
    sentence: 'She is a friend of ours.'
  },
  {
    image: 'images/whichBagIsYours.webp',
    sentence: 'Which bag is yours?'
  },
  {
    image: 'images/theirCarIsRedButOursIsBlue.webp',
    sentence: 'Their car is red but ours is blue.'
  },
  {
    image: 'images/weBoughtThatHouseLastYearItIsOurs.webp',
    sentence: 'We bought that house last year. It is ours.'
  },
  {
    image: 'images/thisCarBelongsToMrAndMrsSenItIsTheirs.webp',
    sentence: 'This car belongs to Mr. and Mrs. Sen. It is theirs.'
  },
  {
    image: 'images/iThinkISawJayDropThisPenIThinkItIsHis.webp',
    sentence: 'I think I saw Jay drop this pen. I think it is his.'
  },
  {
    image: 'images/thisBookIsMineItHasMyNameOnIt.webp',
    sentence: 'This book is mine. It has my name on it.'
  },
  {
    image: 'images/myBrotherAndIMadeThatChairItsOurs.webp',
    sentence: "My brother and I made that chair. It's ours."
  },
  {
    image: 'images/excuseMeThisPhoneIsYoursYouForgotToTakeItWithYou.webp',
    sentence: 'Excuse me. This phone is yours. You forgot to take it with you.'
  },
  {
    image: 'images/herSisterDrewThePictureItIsHers.webp',
    sentence: 'Her sister drew the picture. It is hers.'
  },
  {
    image: 'images/theLittleGirlShoutedGiveTheBallToMeItIsMine.webp',
    sentence: 'The little girl shouted, "Give the ball to me! It is mine!"'
  },
  {
    image: 'images/ariaAreYouSureThisBookBelongsToYourMotherDevYesItsHers.webp',
    sentence: "Aria: Are you sure this book belongs to your mother? Dev: Yes, it's hers."
  },
  {
    image: 'images/amanIsThisRadhasPenMiraNoItsNotHers.webp',
    sentence: "Aman: Is this Radha's pen? Mira: No, it's not hers."
  },
  {
    image: 'images/iThinkTheseKeysAreMineILeftThemOnTheTable.webp',
    sentence: 'I think these keys are mine. I left them on the table.'
  },
  {
    image: 'images/tanviCanFindHerClassroomButSumanAndNinaCanNotFindTheirs.webp',
    sentence: 'Tanvi can find her classroom, but Suman and Nina cannot find theirs.'
  }
];

// Game State
let rounds = [];
let currentRoundIdx = 0;
let roundResults = [];
let roundLogs = [];
let selectedIndices = new Set();
let phase = 'AWAITING_ANSWER'; // 'AWAITING_ANSWER' | 'AWAITING_NEXT' | 'GAME_OVER' | 'REVIEW'
let reviewIndex = 0;

// DOM Elements
const scoreboardEl = document.getElementById('scoreboard');
const roundBadgeEl = document.getElementById('round-badge');
const imageCardEl = document.getElementById('image-card');
const sceneImageEl = document.getElementById('scene-image');
const feedbackLineEl = document.getElementById('feedback-line');
const sentenceCardEl = document.getElementById('sentence-card');
const sentenceWordsEl = document.getElementById('sentence-words');
const btnClearEl = document.getElementById('btn-clear');
const btnSubmitEl = document.getElementById('btn-submit');
const nextBtnEl = document.getElementById('next-btn');

// Split sentence into word tokens preserving leading/trailing punctuation
function tokenizeSentence(sentence) {
  return sentence.trim().split(/\s+/).map((raw, idx) => {
    const match = raw.match(/^([^A-Za-z0-9']*)([A-Za-z0-9']+)([^A-Za-z0-9']*)$/);
    const leadingPunct = match ? match[1] : '';
    const word = match ? match[2] : raw;
    const trailingPunct = match ? match[3] : '';
    const isPronoun = PRONOUN_WORDS.has(word.toLowerCase());
    return { idx, leadingPunct, word, trailingPunct, isPronoun };
  });
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildRounds() {
  const picked = shuffleArray(PRONOUN_SCENES).slice(0, TOTAL_ROUNDS);
  return picked.map((item) => {
    const tokens = tokenizeSentence(item.sentence);
    const expectedIndices = tokens.filter((t) => t.isPronoun).map((t) => t.idx);
    return {
      image: item.image,
      sentence: item.sentence,
      tokens,
      expectedIndices
    };
  });
}

function hideNextOverlay() {
  if (nextBtnEl) {
    nextBtnEl.classList.add('hidden');
    nextBtnEl.style.display = 'none';
    nextBtnEl.style.animation = 'none';
  }
  if (scoreboardEl) {
    scoreboardEl.classList.remove('scoreboard-active-tap');
  }
}

function showNextOverlay() {
  if (phase === 'GAME_OVER' || phase === 'REVIEW') return;
  phase = 'AWAITING_NEXT';
  updateControlsUI();

  if (nextBtnEl) {
    nextBtnEl.classList.remove('hidden');
    nextBtnEl.style.display = 'inline-flex';
    nextBtnEl.style.animation = 'none';
    void nextBtnEl.offsetWidth;
    nextBtnEl.style.animation = 'nextCenterPopIn 0.35s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards';
    nextBtnEl.textContent = (currentRoundIdx >= TOTAL_ROUNDS - 1) ? 'See Results 🎉' : 'Next ➡️';
  }
  if (scoreboardEl) {
    scoreboardEl.classList.add('scoreboard-active-tap');
  }
}

function startGame() {
  const existingModal = document.getElementById('game-over-modal');
  if (existingModal) existingModal.remove();
  const existingReviewBar = document.getElementById('review-bar');
  if (existingReviewBar) existingReviewBar.remove();

  hideNextOverlay();
  rounds = buildRounds();
  currentRoundIdx = 0;
  roundResults = [];
  roundLogs = [];
  selectedIndices = new Set();
  reviewIndex = 0;
  phase = 'AWAITING_ANSWER';

  renderRound(true);
  updateScoreboardUI();
  updateControlsUI();
}

function renderSentenceTokens(tokens, options = {}) {
  if (!sentenceWordsEl) return;
  const { interactive = true, selectedSet = selectedIndices, revealResult = false } = options;

  sentenceWordsEl.innerHTML = '';
  tokens.forEach((tok) => {
    const chunk = document.createElement('span');
    chunk.className = 'word-chunk';

    if (tok.leadingPunct) {
      const pre = document.createElement('span');
      pre.className = 'word-punct';
      pre.textContent = tok.leadingPunct;
      chunk.appendChild(pre);
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'word-chip';
    btn.textContent = tok.word;
    btn.disabled = !interactive;

    const isSelected = selectedSet.has(tok.idx);
    if (revealResult) {
      if (isSelected && tok.isPronoun) {
        btn.classList.add('word-chip--correct');
      } else if (isSelected && !tok.isPronoun) {
        btn.classList.add('word-chip--wrong');
      } else if (!isSelected && tok.isPronoun) {
        btn.classList.add('word-chip--missed');
      }
    } else if (isSelected) {
      btn.classList.add('word-chip--selected');
    }

    btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    if (interactive) {
      btn.onclick = () => toggleWord(tok.idx);
    }

    chunk.appendChild(btn);

    if (tok.trailingPunct) {
      const post = document.createElement('span');
      post.className = 'word-punct';
      post.textContent = tok.trailingPunct;
      chunk.appendChild(post);
    }

    sentenceWordsEl.appendChild(chunk);
  });
}

function renderRound(animate = true) {
  const round = rounds[currentRoundIdx];
  if (!round) return;

  selectedIndices = new Set();

  if (imageCardEl) {
    imageCardEl.classList.remove('card-enter');
    if (animate) {
      void imageCardEl.offsetWidth;
      imageCardEl.classList.add('card-enter');
    }
  }
  if (sentenceCardEl) {
    sentenceCardEl.classList.remove('sentence-shake', 'card-enter');
    if (animate) {
      void sentenceCardEl.offsetWidth;
      sentenceCardEl.classList.add('card-enter');
    }
  }

  if (sceneImageEl) {
    sceneImageEl.src = round.image;
    sceneImageEl.alt = round.sentence;
  }

  if (roundBadgeEl) {
    roundBadgeEl.textContent = `Round ${currentRoundIdx + 1} of ${TOTAL_ROUNDS}`;
  }

  renderSentenceTokens(round.tokens, { interactive: true, selectedSet: selectedIndices, revealResult: false });
}

function toggleWord(wordIdx) {
  if (phase !== 'AWAITING_ANSWER') return;
  if (selectedIndices.has(wordIdx)) {
    selectedIndices.delete(wordIdx);
  } else {
    selectedIndices.add(wordIdx);
  }
  const round = rounds[currentRoundIdx];
  if (round) {
    renderSentenceTokens(round.tokens, { interactive: true, selectedSet: selectedIndices, revealResult: false });
  }
}

function clearSelection() {
  if (phase !== 'AWAITING_ANSWER') return;
  selectedIndices = new Set();
  const round = rounds[currentRoundIdx];
  if (round) {
    renderSentenceTokens(round.tokens, { interactive: true, selectedSet: selectedIndices, revealResult: false });
  }
}

function nudgeSelectionRequired() {
  if (sentenceCardEl) {
    sentenceCardEl.classList.remove('sentence-shake');
    void sentenceCardEl.offsetWidth;
    sentenceCardEl.classList.add('sentence-shake');
    setTimeout(() => {
      if (sentenceCardEl) sentenceCardEl.classList.remove('sentence-shake');
    }, 380);
  }
  if (feedbackLineEl) {
    feedbackLineEl.className = 'text-sm md:text-base font-normal text-amber-300 mb-1 text-center select-none min-h-[26px] flex items-center justify-center shrink-0';
    feedbackLineEl.textContent = 'Tap at least one pronoun first!';
  }
}

function submitAnswer() {
  if (phase !== 'AWAITING_ANSWER') return;
  const round = rounds[currentRoundIdx];
  if (!round) return;

  if (selectedIndices.size === 0) {
    nudgeSelectionRequired();
    return;
  }

  const expectedSet = new Set(round.expectedIndices);
  const isCorrect =
    selectedIndices.size === expectedSet.size &&
    round.expectedIndices.every((idx) => selectedIndices.has(idx));

  roundResults.push(isCorrect);
  const expectedWords = round.tokens.filter((t) => t.isPronoun).map((t) => t.word);
  const selectedWords = round.tokens.filter((t) => selectedIndices.has(t.idx)).map((t) => t.word);

  roundLogs.push({
    round: currentRoundIdx + 1,
    image: round.image,
    sentence: round.sentence,
    tokens: round.tokens,
    expectedWords,
    selectedWords,
    selectedIndices: Array.from(selectedIndices),
    isCorrect
  });

  renderSentenceTokens(round.tokens, { interactive: false, selectedSet: selectedIndices, revealResult: true });

  if (feedbackLineEl) {
    feedbackLineEl.className = 'mb-1 text-center select-none min-h-[26px] flex items-center justify-center shrink-0';
    feedbackLineEl.innerHTML = isCorrect
      ? `<span class="feedback-pill feedback-pill--correct">✓ Great! ${expectedWords.join(', ')}</span>`
      : `<span class="feedback-pill feedback-pill--wrong">✗ Pronouns: ${expectedWords.join(', ')}</span>`;
  }

  showEmojiFeedback(isCorrect);
  updateScoreboardUI();
  showNextOverlay();
}

function advanceRound() {
  if (phase !== 'AWAITING_NEXT') return;
  hideNextOverlay();

  if (currentRoundIdx >= TOTAL_ROUNDS - 1) {
    endGame();
    return;
  }

  currentRoundIdx += 1;
  phase = 'AWAITING_ANSWER';
  renderRound(true);
  updateScoreboardUI();
  updateControlsUI();
}

function updateControlsUI() {
  const canEdit = phase === 'AWAITING_ANSWER';
  if (btnClearEl) btnClearEl.disabled = !canEdit;
  if (btnSubmitEl) btnSubmitEl.disabled = !canEdit;

  if (feedbackLineEl && phase === 'AWAITING_ANSWER') {
    feedbackLineEl.className = 'is-instruction text-sm md:text-base font-light text-indigo-200 opacity-50 mb-1 text-center select-none min-h-[26px] flex items-center justify-center shrink-0';
    feedbackLineEl.textContent = 'Tap all the pronouns in the sentence, then tap Submit';
  }
}

function updateScoreboardUI() {
  if (!scoreboardEl) return;
  scoreboardEl.innerHTML = '';

  for (let i = 0; i < TOTAL_ROUNDS; i += 1) {
    const marker = document.createElement('span');
    if (i < roundResults.length) {
      marker.innerText = roundResults[i] ? '✅' : '❌';
      if (phase === 'GAME_OVER' || phase === 'REVIEW') {
        marker.style.cursor = 'pointer';
        marker.title = `Tap to inspect Round ${i + 1}`;
        marker.className = 'inline-flex items-center justify-center rounded-full px-0.5 transition-all';
        if (phase === 'REVIEW' && i === reviewIndex) {
          marker.style.transform = 'scale(1.28)';
          marker.style.boxShadow = '0 0 0 2px #818cf8';
          marker.style.background = 'rgba(99, 102, 241, 0.35)';
        }
        marker.onclick = (e) => {
          e.stopPropagation();
          if (phase === 'REVIEW') renderReviewRound(i);
          else enterReviewMode(i);
        };
      }
    } else {
      marker.innerText = '⚪';
      marker.style.opacity = (i === currentRoundIdx && phase !== 'GAME_OVER' && phase !== 'REVIEW') ? '0.75' : '0.3';
    }
    scoreboardEl.appendChild(marker);
  }
}

function showEmojiFeedback(isCorrect) {
  const emoji = document.createElement('div');
  emoji.classList.add('emoji-feedback');

  if (isCorrect) {
    emoji.innerText = '✅😉👍';
    emoji.classList.add('fly-up');
  } else {
    emoji.innerText = '❌😟❌';
    emoji.classList.add('fly-down');
  }

  document.body.appendChild(emoji);
  setTimeout(() => {
    emoji.remove();
  }, 2000);
}

// Review Mode
function enterReviewMode(startIdx = 0) {
  if (!roundLogs.length) return;
  const existingModal = document.getElementById('game-over-modal');
  if (existingModal) existingModal.remove();
  hideNextOverlay();
  phase = 'REVIEW';
  reviewIndex = Math.max(0, Math.min(startIdx, roundLogs.length - 1));
  updateControlsUI();
  renderReviewRound(reviewIndex);
}

function exitReviewMode() {
  const bar = document.getElementById('review-bar');
  if (bar) bar.remove();
  endGame();
}

function renderReviewRound(idx) {
  const entry = roundLogs[idx];
  if (!entry) return;
  reviewIndex = idx;
  currentRoundIdx = idx;

  if (sceneImageEl) {
    sceneImageEl.src = entry.image;
    sceneImageEl.alt = entry.sentence;
  }
  if (roundBadgeEl) {
    roundBadgeEl.textContent = `Round ${entry.round} of ${TOTAL_ROUNDS}`;
  }
  if (imageCardEl) {
    imageCardEl.classList.remove('card-enter');
  }
  if (sentenceCardEl) {
    sentenceCardEl.classList.remove('sentence-shake', 'card-enter');
  }

  renderSentenceTokens(entry.tokens, {
    interactive: false,
    selectedSet: new Set(entry.selectedIndices),
    revealResult: true
  });

  if (feedbackLineEl) {
    feedbackLineEl.className = 'mb-1 text-center select-none min-h-[26px] flex items-center justify-center shrink-0';
    feedbackLineEl.innerHTML = entry.isCorrect
      ? `<span class="feedback-pill feedback-pill--correct">✓ ${entry.expectedWords.join(', ')}</span>`
      : `<span class="feedback-pill feedback-pill--wrong">✗ Pronouns: ${entry.expectedWords.join(', ')}</span>`;
  }

  let reviewBar = document.getElementById('review-bar');
  if (!reviewBar) {
    reviewBar = document.createElement('div');
    reviewBar.id = 'review-bar';
    reviewBar.className = 'fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex flex-wrap items-center justify-center gap-2 bg-slate-900/95 border-2 border-indigo-400/70 rounded-full px-3 py-1.5 shadow-[0_8px_28px_rgba(0,0,0,0.7)] backdrop-blur-md max-w-[95vw]';
    document.body.appendChild(reviewBar);
  }

  const tappedLabel = entry.selectedWords.length ? entry.selectedWords.join(', ') : '—';
  const ansColor = entry.isCorrect ? 'text-emerald-300' : 'text-rose-300';
  reviewBar.innerHTML = `
    <button type="button" onclick="renderReviewRound(${idx - 1})" ${idx <= 0 ? 'disabled' : ''}
      class="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs md:text-sm font-black text-white cursor-pointer">⬅️</button>
    <div class="px-2 text-xs md:text-sm font-bold text-slate-200 text-center">
      <span class="text-indigo-300 font-black">R${entry.round}:</span>
      <span class="${ansColor}">Tapped: <b>${tappedLabel}</b></span>
      <span class="text-slate-400 mx-1">•</span>
      <span class="text-emerald-300">Pronouns: <b>${entry.expectedWords.join(', ')}</b></span>
    </div>
    <button type="button" onclick="renderReviewRound(${idx + 1})" ${idx >= roundLogs.length - 1 ? 'disabled' : ''}
      class="px-3 py-1.5 rounded-full bg-slate-800 hover:bg-slate-700 disabled:opacity-35 text-xs md:text-sm font-black text-white cursor-pointer">➡️</button>
    <button type="button" onclick="exitReviewMode()"
      class="px-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-xs md:text-sm font-black text-white cursor-pointer">📊 Score Card</button>
  `;

  updateScoreboardUI();
}

// Centered Score Card Modal with Close Button
function closeScoreCardModal() {
  const existing = document.getElementById('game-over-modal');
  if (existing) existing.remove();
}
window.closeScoreCardModal = closeScoreCardModal;

function endGame() {
  const existingReviewBar = document.getElementById('review-bar');
  if (existingReviewBar) existingReviewBar.remove();
  hideNextOverlay();
  phase = 'GAME_OVER';
  updateControlsUI();

  const existing = document.getElementById('game-over-modal');
  if (existing) existing.remove();

  const score = roundResults.filter(Boolean).length;
  const title = score >= 8 ? '🎉 Amazing Job!' : '🎉 All Done!';

  const modal = document.createElement('div');
  modal.id = 'game-over-modal';
  modal.className = 'fixed inset-0 bg-black/70 backdrop-blur-md z-50 flex items-center justify-center p-4';

  modal.innerHTML = `
    <div class="relative text-center bg-slate-800/95 backdrop-blur-md p-6 md:p-8 rounded-3xl border-4 border-slate-600 shadow-[0_0_40px_rgba(0,0,0,0.85)] w-80 md:w-96 animate-popIn">
      <button type="button" onclick="closeScoreCardModal()" aria-label="Close score card" title="Close"
        class="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-slate-700/80 hover:bg-slate-600 active:scale-95 text-slate-300 hover:text-white flex items-center justify-center text-lg font-black transition-all cursor-pointer">✕</button>
      <div class="text-3xl md:text-4xl font-black text-white mb-2 pr-8">${title}</div>
      <div class="text-2xl md:text-3xl text-emerald-400 font-extrabold mb-6">Score: ${score} / ${TOTAL_ROUNDS}</div>
      <div class="flex flex-col gap-3">
        <button type="button" onclick="enterReviewMode(0)" class="w-full min-h-[52px] py-3.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 active:scale-95 rounded-2xl text-white text-lg md:text-xl font-bold shadow-xl transition-all cursor-pointer flex items-center justify-center">Review 🔍</button>
        <button type="button" onclick="startGame()" class="w-full min-h-[52px] py-3.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 active:scale-95 rounded-2xl text-white text-lg md:text-xl font-bold shadow-xl transition-all cursor-pointer flex items-center justify-center">Play Again 🔄</button>
        <a href="../../index.html" class="w-full min-h-[52px] py-3.5 bg-slate-700 hover:bg-slate-600 active:bg-slate-800 active:scale-95 rounded-2xl text-white text-lg md:text-xl font-bold shadow-xl transition-all cursor-pointer flex items-center justify-center no-underline">🏠 All Games</a>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
  updateScoreboardUI();
}

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === 'ArrowRight') {
    if (phase === 'AWAITING_ANSWER') submitAnswer();
    else if (phase === 'AWAITING_NEXT') advanceRound();
  }
});

// Expose inline handlers for HTML onclick attributes
window.startGame = startGame;
window.clearSelection = clearSelection;
window.submitAnswer = submitAnswer;
window.advanceRound = advanceRound;
window.enterReviewMode = enterReviewMode;
window.exitReviewMode = exitReviewMode;
window.renderReviewRound = renderReviewRound;

// Initialize on load
window.onload = () => {
  startGame();
};
