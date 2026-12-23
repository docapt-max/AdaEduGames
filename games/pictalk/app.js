document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  const ZOOM_SCALE = 1.75;
  const LOOK_SECONDS = 30;
  const QUESTIONS_PER_SCENE = 3;
  const RING_CIRCUMFERENCE = 2 * Math.PI * 36; // r = 36
  const SEEN_STORAGE_PREFIX = "pictalk_seen_questions_v1::";
  const ACTIVE_PLAYER_KEY = "adae_active_player_id";

  // Embedded fallback (matches scenes.json exactly) if opened via file://
  const FALLBACK_SCENES = [
    {
      id: "engaged_classroom",
      title: "An Engaged Classroom",
      image: "images/classroom.webp",
      questions: [
        { text: "What is drawn on the board?", answer: "The sun is drawn on the board." },
        { text: "Name five items you can see in the classroom.", answer: "Books, globe, chairs, bags and blackboard are seen in the classroom." },
        { text: "What are the students doing?", answer: "They are listening to the class teacher." },
        { text: "How many children are there in the classroom?", answer: "There are fourteen children in the classroom." },
        { text: "How many dinosaur toys are there in the class?", answer: "There are two dinosaur toys in the class." }
      ]
    },
    {
      id: "neighborhood_festival",
      title: "Neighborhood Festival",
      image: "images/festival.webp",
      questions: [
        { text: "Name 3 colors being used in this festival.", answer: "Red, yellow and green are being used in this festival." },
        { text: "What decorations do you see?", answer: "Flowers, lanterns and rangoli are being used as decoration." },
        { text: "How many people are sitting around rangoli?", answer: "Eight people are sitting around rangoli." },
        { text: "What shapes are inside the rangoli?", answer: "I can see flower, circle and semicircle shapes inside the rangoli." },
        { text: "What colors are inside the rangoli?", answer: "Pink, green and yellow are inside the rangoli." }
      ]
    },
    {
      id: "busy_market",
      title: "Busy Market Place",
      image: "images/market.webp",
      questions: [
        { text: "Name three fruits being sold at the stall.", answer: "Banana, mango and apple are being sold at the stall." },
        { text: "Name three vegetables being sold at the stall.", answer: "Brinjal, palak and carrot are being sold at the stall." },
        { text: "Name 3 animals in this street.", answer: "The animals on this street are goat, dog, pigeon and monkey." },
        { text: "What items are the shopkeepers selling?", answer: "The shopkeepers are selling vegetables, fruits, flowers and tea." }
      ]
    },
    {
      id: "sunny_park",
      title: "Park on a Sunny Holiday",
      image: "images/park.webp",
      questions: [
        { text: "What animals can be seen in the park?", answer: "In the park I can see dogs, squirrels and birds." },
        { text: "How many ducks are there in the lake?", answer: "There are 6 ducks in the lake." },
        { text: "What colour is a butterfly in this park?", answer: "The butterfly is blue in colour." },
        { text: "What musical instrument can you see in the park?", answer: "There is a guitar in the park." },
        { text: "How many people are reading books in the park?", answer: "Two people are reading a book in the park." }
      ]
    },
    {
      id: "swimming_pool",
      title: "At the Swimming Pool",
      image: "images/pool.webp",
      questions: [
        { text: "How many balls do you see in the pool?", answer: "There are four balls in the pool." },
        { text: "What colour is pool water?", answer: "Pool water is blue in colour." },
        { text: "How many children are eating ice cream near the pool?", answer: "Six children are eating ice cream near the pool." },
        { text: "Why is a lady sitting on a tall chair?", answer: "She is sitting on a tall chair to see if anybody needs help." },
        { text: "What animals can you see here?", answer: "I can see a dog and birds." }
      ]
    },
    {
      id: "railway_station",
      title: "A Busy Railway Station",
      image: "images/station.webp",
      questions: [
        { text: "What are the passengers carrying?", answer: "Passengers are carrying suitcases and bags." },
        { text: "What animals do you see?", answer: "I can see a monkey and birds." },
        { text: "What time is it at the station?", answer: "It is 10 past 10 in the morning." },
        { text: "What is for sale at the station?", answer: "Books, food and balloons are for sale at the station." }
      ]
    }
  ];

  // State
  let scenes = [];
  let currentSceneIndex = -1;
  let currentQuestions = [];
  let currentQuestionIndex = -1; // -1 = Look-First mode
  let isSheetOpen = false;
  let isAnswerVisible = false;
  let activePlayerKey = resolvePlayerKey();
  let seenByScene = loadSeenMap(activePlayerKey);
  let cycleResetPending = false; // True when current batch wrapped past the end of unseen questions

  // Zoom & Pan state
  let isZoomed = false;
  let panX = 0;
  let panY = 0;
  let isDragging = false;
  let dragMoved = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let panStartX = 0;
  let panStartY = 0;
  let lastTapTime = 0;

  // Countdown timer state
  let timerId = null;
  let secondsLeft = LOOK_SECONDS;
  let timerPaused = false;

  // DOM Elements
  const sceneBadge = document.getElementById("scene-badge");
  const nextSceneBtn = document.getElementById("next-scene-btn");
  const zoomStatus = document.getElementById("zoom-status");
  const imageContainer = document.getElementById("image-container");
  const mainImage = document.getElementById("main-image");
  const resetPanBtn = document.getElementById("reset-pan-btn");

  const questionPanel = document.getElementById("question-panel");
  const sheetHeader = document.getElementById("sheet-header");
  const sheetPullChip = document.getElementById("sheet-pull-chip");
  const sheetToggleBtn = document.getElementById("sheet-toggle-btn");
  const sheetHandleBtn = document.getElementById("sheet-handle-btn");

  const lookFirstCard = document.getElementById("look-first-card");
  const ringProgress = document.getElementById("ring-progress");
  const countdownSeconds = document.getElementById("countdown-seconds");
  const startBtn = document.getElementById("start-btn");
  const timerToggleBtn = document.getElementById("timer-toggle-btn");

  const questionActiveRow = document.getElementById("question-active-row");
  const questionCardSlot = document.getElementById("question-card-slot");
  const counterSpan = document.getElementById("counter");
  const progressDots = document.getElementById("progress-dots");
  const toggleAnswerBtn = document.getElementById("toggle-answer-btn");
  const prevBtn = document.getElementById("prev-btn");
  const nextBtn = document.getElementById("next-btn");

  // =========================================================
  // Per-Player Seen-Question Tracking (localStorage + CloudSync)
  // =========================================================
  function normalizeQuestionKey(q) {
    const raw = typeof q === "string" ? q : (q && q.text) || "";
    return raw.trim().replace(/\s+/g, " ").toLowerCase();
  }

  function resolvePlayerKey() {
    const snap = window.CloudSync && typeof window.CloudSync.getSnapshot === "function"
      ? window.CloudSync.getSnapshot()
      : null;
    if (snap && snap.activePlayer && snap.activePlayer.id) {
      return String(snap.activePlayer.id);
    }
    try {
      const stored = window.localStorage.getItem(ACTIVE_PLAYER_KEY);
      if (stored) return stored;
    } catch {
      // Ignore storage errors
    }
    return "local";
  }

  function sanitizeSeenMap(raw) {
    const out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    Object.keys(raw).forEach((sceneId) => {
      const arr = raw[sceneId];
      if (Array.isArray(arr)) {
        const clean = [];
        const uniq = new Set();
        arr.forEach((item) => {
          if (typeof item !== "string") return;
          const k = normalizeQuestionKey(item);
          if (k && !uniq.has(k)) {
            uniq.add(k);
            clean.push(k);
          }
        });
        out[sceneId] = clean;
      }
    });
    return out;
  }

  function loadSeenMap(playerKey) {
    try {
      const raw = window.localStorage.getItem(`${SEEN_STORAGE_PREFIX}${playerKey}`);
      return raw ? sanitizeSeenMap(JSON.parse(raw)) : {};
    } catch {
      return {};
    }
  }

  function saveSeenMap(syncToCloud = true) {
    try {
      window.localStorage.setItem(`${SEEN_STORAGE_PREFIX}${activePlayerKey}`, JSON.stringify(seenByScene));
    } catch {
      // Ignore quota/private-mode errors
    }
    if (syncToCloud && window.CloudSync && typeof window.CloudSync.saveSettings === "function") {
      window.CloudSync.saveSettings("pictalk", { seenByScene });
    }
  }

  function mergeSeenMaps(localMap, remoteMap) {
    const merged = sanitizeSeenMap(localMap);
    const remoteClean = sanitizeSeenMap(remoteMap);
    Object.keys(remoteClean).forEach((sceneId) => {
      const set = new Set(merged[sceneId] || []);
      remoteClean[sceneId].forEach((k) => set.add(k));
      merged[sceneId] = Array.from(set);
    });
    return merged;
  }

  function markQuestionSeen(sceneId, q) {
    if (!sceneId || !q) return;
    const key = normalizeQuestionKey(q);
    if (!key) return;

    const sceneObj = scenes.find((s) => s.id === sceneId);
    const validKeys = sceneObj
      ? new Set((sceneObj.questions || []).map((item) => normalizeQuestionKey(item)))
      : null;

    let list = Array.isArray(seenByScene[sceneId]) ? [...seenByScene[sceneId]] : [];
    if (validKeys) {
      list = list.filter((k) => validKeys.has(k));
    }

    if (cycleResetPending) {
      // Start a fresh cycle so unseen questions are prioritized again next visit,
      // while keeping the questions actually shown in this round inside seen.
      cycleResetPending = false;
      list = [];
    }

    if (!list.includes(key)) {
      list.push(key);
      seenByScene[sceneId] = list;
      saveSeenMap(true);
    }
  }

  function shuffleArray(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function pickQuestionsForScene(scene, count) {
    const pool = Array.isArray(scene.questions) ? scene.questions : [];
    if (pool.length <= count) {
      cycleResetPending = true;
      return shuffleArray(pool);
    }

    const validKeys = new Set(pool.map((q) => normalizeQuestionKey(q)));
    const storedSeen = (seenByScene[scene.id] || []).filter((k) => validKeys.has(k));
    if (storedSeen.length !== (seenByScene[scene.id] || []).length) {
      // Prune keys belonging to removed/replaced questions from earlier days
      seenByScene[scene.id] = storedSeen;
      saveSeenMap(true);
    }

    const seenSet = new Set(storedSeen);
    const unseen = pool.filter((q) => !seenSet.has(normalizeQuestionKey(q)));
    const seen = pool.filter((q) => seenSet.has(normalizeQuestionKey(q)));

    if (unseen.length >= count) {
      cycleResetPending = false;
      return shuffleArray(unseen).slice(0, count);
    }

    // Fewer than `count` unseen left: show all unseen first, then fill with random previously seen
    cycleResetPending = true;
    const chosen = shuffleArray(unseen);
    const remainingNeeded = count - chosen.length;
    const fill = shuffleArray(seen).slice(0, remainingNeeded);
    return chosen.concat(fill);
  }

  function syncPlayerFromCloud() {
    if (!window.CloudSync) return;

    if (typeof window.CloudSync.subscribe === "function") {
      window.CloudSync.subscribe(() => {
        const nextKey = resolvePlayerKey();
        if (nextKey !== activePlayerKey) {
          activePlayerKey = nextKey;
          seenByScene = loadSeenMap(activePlayerKey);
          if (typeof window.CloudSync.loadSettings === "function") {
            window.CloudSync.loadSettings("pictalk", (remote) => {
              if (remote && remote.seenByScene) {
                seenByScene = mergeSeenMaps(seenByScene, remote.seenByScene);
                saveSeenMap(false);
              }
            });
          }
        }
      });
    }

    if (typeof window.CloudSync.loadSettings === "function") {
      window.CloudSync.loadSettings("pictalk", (remote) => {
        activePlayerKey = resolvePlayerKey();
        const localMap = loadSeenMap(activePlayerKey);
        if (remote && remote.seenByScene) {
          seenByScene = mergeSeenMaps(localMap, remote.seenByScene);
          saveSeenMap(false);
        } else {
          seenByScene = localMap;
        }
        // If still on Look-First mode (no question shown yet), re-pick using merged history
        if (currentSceneIndex >= 0 && currentQuestionIndex === -1 && scenes[currentSceneIndex]) {
          currentQuestions = pickQuestionsForScene(scenes[currentSceneIndex], QUESTIONS_PER_SCENE);
        }
      });
    }
  }

  // 1. Load scenes via relative ./scenes.json
  fetch("./scenes.json")
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then((data) => {
      scenes = Array.isArray(data) && data.length ? data : FALLBACK_SCENES;
      initApp();
    })
    .catch(() => {
      scenes = FALLBACK_SCENES;
      initApp();
    });

  function initApp() {
    bindEvents();
    loadRandomScene();
    syncPlayerFromCloud();
  }

  function pickRandomSceneIndex() {
    if (scenes.length <= 1) return 0;
    let nextIndex = currentSceneIndex;
    while (nextIndex === currentSceneIndex) {
      nextIndex = Math.floor(Math.random() * scenes.length);
    }
    return nextIndex;
  }

  function loadRandomScene() {
    const index = pickRandomSceneIndex();
    loadScene(index);
  }

  function setSheetOpen(open) {
    isSheetOpen = Boolean(open);
    if (questionPanel) {
      questionPanel.classList.toggle("is-closed", !isSheetOpen);
      questionPanel.setAttribute("aria-hidden", String(!isSheetOpen));
    }
    if (sheetPullChip) {
      sheetPullChip.classList.toggle("is-hidden", isSheetOpen);
    }
    if (sheetToggleBtn) {
      sheetToggleBtn.textContent = isSheetOpen ? "Hide ⌄" : "Show ⌃";
    }
    if (isZoomed) {
      window.requestAnimationFrame(() => applyImageTransform());
    }
  }

  function loadScene(index) {
    currentSceneIndex = index;
    currentQuestionIndex = -1;
    isAnswerVisible = false;
    cycleResetPending = false;
    const scene = scenes[index];
    currentQuestions = pickQuestionsForScene(scene, QUESTIONS_PER_SCENE);

    mainImage.src = scene.image;
    mainImage.alt = scene.title || "Picture comprehension scene";
    if (sceneBadge) {
      sceneBadge.textContent = scene.title || "PicTalk";
    }

    setSheetOpen(false);
    resetZoom();
    showLookFirstMode();
  }

  // 2. Look-First Mode & 30s Countdown Ring
  function showLookFirstMode() {
    currentQuestionIndex = -1;
    lookFirstCard.hidden = false;
    questionActiveRow.hidden = true;
    counterSpan.textContent = "Look at the picture";
    progressDots.innerHTML = "";
    startCountdown();
  }

  function startCountdown() {
    stopCountdown();
    secondsLeft = LOOK_SECONDS;
    timerPaused = false;
    timerToggleBtn.textContent = "Pause Timer";
    updateCountdownUI();

    timerId = window.setInterval(() => {
      if (timerPaused) return;
      secondsLeft = Math.max(0, secondsLeft - 1);
      updateCountdownUI();
      if (secondsLeft === 0) {
        stopCountdown();
      }
    }, 1000);
  }

  function stopCountdown() {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  }

  function updateCountdownUI() {
    countdownSeconds.textContent = secondsLeft > 0 ? `${secondsLeft}s` : "Ready!";
    const elapsedFraction = (LOOK_SECONDS - secondsLeft) / LOOK_SECONDS;
    ringProgress.style.strokeDasharray = String(RING_CIRCUMFERENCE);
    ringProgress.style.strokeDashoffset = String(RING_CIRCUMFERENCE * elapsedFraction);
  }

  // 3. One-at-a-Time Question Card + Show Answer Toggle in Bottom Sheet
  function updateAnswerVisibilityUI() {
    const answerBox = questionCardSlot ? questionCardSlot.querySelector(".answer-box") : null;
    if (answerBox) {
      answerBox.hidden = !isAnswerVisible;
    }
    if (toggleAnswerBtn) {
      toggleAnswerBtn.classList.toggle("is-showing", isAnswerVisible);
      toggleAnswerBtn.setAttribute("aria-expanded", String(isAnswerVisible));
      toggleAnswerBtn.textContent = isAnswerVisible ? "🙈 Hide Answer" : "👁 Show Answer";
    }
  }

  function toggleAnswer() {
    if (currentQuestionIndex < 0) return;
    const q = currentQuestions[currentQuestionIndex];
    if (!q || !q.answer) return;
    isAnswerVisible = !isAnswerVisible;
    updateAnswerVisibilityUI();
  }

  function startQuestions() {
    stopCountdown();
    setSheetOpen(true);
    currentQuestionIndex = 0;
    renderCurrentQuestion();
  }

  function renderCurrentQuestion() {
    const scene = scenes[currentSceneIndex];
    const q = currentQuestions[currentQuestionIndex];
    if (!q) return;

    lookFirstCard.hidden = true;
    questionActiveRow.hidden = false;
    isAnswerVisible = false;

    const card = document.createElement("article");
    card.className = "question-card";

    const text = document.createElement("p");
    text.className = "question-text";
    text.textContent = typeof q === "string" ? q : q.text;
    card.appendChild(text);

    const answerStr = typeof q === "object" && q.answer ? q.answer : "";
    if (answerStr) {
      const answerBox = document.createElement("div");
      answerBox.className = "answer-box";
      answerBox.hidden = true;
      answerBox.textContent = `A: ${answerStr}`;
      card.appendChild(answerBox);
    }

    if (toggleAnswerBtn) {
      toggleAnswerBtn.hidden = !answerStr;
      toggleAnswerBtn.disabled = !answerStr;
    }

    questionCardSlot.innerHTML = "";
    questionCardSlot.appendChild(card);

    updateAnswerVisibilityUI();
    updateNavigation(currentQuestions.length);

    if (scene) {
      markQuestionSeen(scene.id, q);
    }
  }

  function updateNavigation(total) {
    counterSpan.textContent = `Question ${currentQuestionIndex + 1} of ${total}`;
    prevBtn.disabled = currentQuestionIndex <= 0;
    nextBtn.disabled = currentQuestionIndex >= total - 1;

    progressDots.innerHTML = "";
    for (let i = 0; i < total; i += 1) {
      const dot = document.createElement("span");
      dot.className = "progress-dot";
      if (i < currentQuestionIndex) dot.classList.add("done");
      if (i === currentQuestionIndex) dot.classList.add("current");
      progressDots.appendChild(dot);
    }
  }

  function showNextQuestion() {
    if (currentQuestionIndex === -1) {
      startQuestions();
      return;
    }
    const total = currentQuestions.length;
    if (currentQuestionIndex < total - 1) {
      currentQuestionIndex += 1;
      setSheetOpen(true);
      renderCurrentQuestion();
    }
  }

  function showPrevQuestion() {
    if (currentQuestionIndex > 0) {
      currentQuestionIndex -= 1;
      setSheetOpen(true);
      renderCurrentQuestion();
    }
  }

  // 4. Interactive 1.75x Zoom & Drag/Pan (iPad Safari Pointer Events)
  function applyImageTransform() {
    if (!isZoomed) {
      mainImage.style.transform = "translate3d(0, 0, 0) scale(1)";
      return;
    }
    clampPan();
    mainImage.style.transform = `translate3d(${panX}px, ${panY}px, 0) scale(${ZOOM_SCALE})`;
  }

  function clampPan() {
    const containerRect = imageContainer.getBoundingClientRect();
    const imgWidth = mainImage.offsetWidth * ZOOM_SCALE;
    const imgHeight = mainImage.offsetHeight * ZOOM_SCALE;

    const maxX = Math.max(0, (imgWidth - containerRect.width) / 2);
    const maxY = Math.max(0, (imgHeight - containerRect.height) / 2);

    panX = Math.min(maxX, Math.max(-maxX, panX));
    panY = Math.min(maxY, Math.max(-maxY, panY));
  }

  function toggleZoom() {
    isZoomed = !isZoomed;
    if (!isZoomed) {
      resetZoom();
      return;
    }
    panX = 0;
    panY = 0;
    imageContainer.classList.add("zoomed");
    resetPanBtn.hidden = false;
    zoomStatus.textContent = "Drag picture to look around (1.75×)";
    applyImageTransform();
  }

  function resetZoom() {
    isZoomed = false;
    isDragging = false;
    panX = 0;
    panY = 0;
    imageContainer.classList.remove("zoomed", "dragging");
    resetPanBtn.hidden = true;
    zoomStatus.textContent = "Double tap to zoom";
    applyImageTransform();
  }

  // 5. Event Wiring
  function bindEvents() {
    nextSceneBtn.addEventListener("click", loadRandomScene);
    startBtn.addEventListener("click", startQuestions);
    if (toggleAnswerBtn) {
      toggleAnswerBtn.addEventListener("click", toggleAnswer);
    }

    if (sheetToggleBtn) {
      sheetToggleBtn.addEventListener("click", () => {
        setSheetOpen(!isSheetOpen);
      });
    }

    if (sheetHandleBtn) {
      sheetHandleBtn.addEventListener("click", () => {
        setSheetOpen(!isSheetOpen);
      });
    }

    // Middle-bottom arrow chip: swipe up (or tap) to open bottom sheet
    if (sheetPullChip) {
      let pullStartY = 0;
      let pullTracking = false;

      sheetPullChip.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        pullStartY = e.clientY;
        pullTracking = true;
        try { sheetPullChip.setPointerCapture(e.pointerId); } catch (_) {}
      });

      sheetPullChip.addEventListener("pointermove", (e) => {
        if (!pullTracking) return;
        const dy = pullStartY - e.clientY; // positive = swipe up
        if (dy >= 18) {
          pullTracking = false;
          setSheetOpen(true);
        }
      });

      const endPull = () => {
        pullTracking = false;
      };
      sheetPullChip.addEventListener("pointerup", endPull);
      sheetPullChip.addEventListener("pointercancel", endPull);

      sheetPullChip.addEventListener("click", (e) => {
        e.stopPropagation();
        setSheetOpen(true);
      });
    }

    // Swipe down on bottom sheet header to close it
    if (sheetHeader) {
      let closeStartY = 0;
      let closeTracking = false;

      sheetHeader.addEventListener("pointerdown", (e) => {
        if (!isSheetOpen) return;
        if (e.target.closest("a, button") && !e.target.closest("#sheet-handle-btn")) return;
        closeStartY = e.clientY;
        closeTracking = true;
      });

      sheetHeader.addEventListener("pointermove", (e) => {
        if (!closeTracking) return;
        const dy = e.clientY - closeStartY; // positive = swipe down
        if (dy >= 28) {
          closeTracking = false;
          setSheetOpen(false);
        }
      });

      const endClose = () => {
        closeTracking = false;
      };
      sheetHeader.addEventListener("pointerup", endClose);
      sheetHeader.addEventListener("pointercancel", endClose);
    }

    timerToggleBtn.addEventListener("click", () => {
      timerPaused = !timerPaused;
      timerToggleBtn.textContent = timerPaused ? "Resume Timer" : "Pause Timer";
    });

    prevBtn.addEventListener("click", showPrevQuestion);
    nextBtn.addEventListener("click", showNextQuestion);

    resetPanBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      resetZoom();
    });

    let edgeSwipeStartY = 0;
    let edgeSwipeTracking = false;

    imageContainer.addEventListener("pointerdown", (e) => {
      if (e.target.closest("#reset-pan-btn, #sheet-pull-chip")) return;

      if (!isZoomed) {
        const rect = imageContainer.getBoundingClientRect();
        if (!isSheetOpen && e.clientY >= rect.bottom - 56) {
          edgeSwipeStartY = e.clientY;
          edgeSwipeTracking = true;
        }
        return;
      }

      isDragging = true;
      dragMoved = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      panStartX = panX;
      panStartY = panY;
      imageContainer.classList.add("dragging");
      imageContainer.setPointerCapture(e.pointerId);
    });

    imageContainer.addEventListener("pointermove", (e) => {
      if (edgeSwipeTracking && !isZoomed && !isSheetOpen) {
        if (edgeSwipeStartY - e.clientY >= 24) {
          edgeSwipeTracking = false;
          dragMoved = true;
          setSheetOpen(true);
        }
        return;
      }
      if (!isDragging || !isZoomed) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        dragMoved = true;
      }
      panX = panStartX + dx;
      panY = panStartY + dy;
      applyImageTransform();
    });

    function endDrag() {
      edgeSwipeTracking = false;
      if (!isDragging) return;
      isDragging = false;
      imageContainer.classList.remove("dragging");
    }

    imageContainer.addEventListener("pointerup", endDrag);
    imageContainer.addEventListener("pointercancel", endDrag);

    imageContainer.addEventListener("click", (e) => {
      if (e.target.closest("#reset-pan-btn, #sheet-pull-chip")) return;
      if (dragMoved) {
        dragMoved = false;
        return;
      }

      const now = Date.now();
      if (now - lastTapTime < 320) {
        toggleZoom();
        lastTapTime = 0;
      } else {
        lastTapTime = now;
      }
    });

    window.addEventListener("resize", () => {
      if (isZoomed) applyImageTransform();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && isZoomed) {
        resetZoom();
      } else if (e.key === "ArrowLeft") {
        showPrevQuestion();
      } else if (e.key === "ArrowRight") {
        showNextQuestion();
      } else if (e.key === "a" || e.key === "A") {
        toggleAnswer();
      }
    });
  }
});
