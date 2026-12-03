document.addEventListener("DOMContentLoaded", () => {
  "use strict";

  const ZOOM_SCALE = 1.75;
  const LOOK_SECONDS = 30;
  const QUESTIONS_PER_SCENE = 3;
  const RING_CIRCUMFERENCE = 2 * Math.PI * 36; // r = 36

  // Embedded fallback if opened directly via file:// instead of GitHub Pages / HTTP server
  const FALLBACK_SCENES = [
    {
      id: "sunny_park",
      title: "Park on a Sunny Holiday",
      image: "images/park.webp",
      questions: [
        { text: "What games are the children playing in the park?" },
        { text: "Spot three things in the sky or trees. Describe where each one is." },
        { text: "Who is taking care of the younger children?" },
        { text: "Write 3 sentences about what you would do first if you visited this park." }
      ]
    },
    {
      id: "railway_station",
      title: "A Busy Railway Station",
      image: "images/station.webp",
      questions: [
        { text: "What are the passengers carrying, and how are they moving their luggage?" },
        { text: "Find the station clock and platform sign. What details can you read?" },
        { text: "Who are the two different workers you see on the platform and what are their jobs?" },
        { text: "Pick one family on the platform. Where are they going? Write 2 sentences." }
      ]
    },
    {
      id: "engaged_classroom",
      title: "An Engaged Classroom",
      image: "images/classroom.webp",
      questions: [
        { text: "What subject do you think the teacher is teaching?" },
        { text: "Name five items you can see in the classroom." },
        { text: "How many children have put their hands up in the class?" },
        { text: "Write 3 sentences comparing this classroom to your own classroom." }
      ]
    },
    {
      id: "busy_market",
      title: "Busy Market Place",
      image: "images/market.webp",
      questions: [
        { text: "Name four fruits or vegetables being sold at the stalls." },
        { text: "Which stall looks the most colorful? Describe the items on display." },
        { text: "What are the shopkeepers and customers doing? Describe one conversation." },
        { text: "Imagine you have ₹100 to spend at this market. What will you buy and why?" }
      ]
    },
    {
      id: "swimming_pool",
      title: "At the Swimming Pool",
      image: "images/pool.webp",
      questions: [
        { text: "What safety gear are the swimmers wearing in the water?" },
        { text: "Count how many people are inside the pool and how many are outside." },
        { text: "Why should we not run around a swimming pool?" },
        { text: "Write 1 sentence describing how the water feels." }
      ]
    },
    {
      id: "neighborhood_festival",
      title: "Neighborhood Festival",
      image: "images/festival.webp",
      questions: [
        { text: "What colors can you spot on the houses, balconies, and streets?" },
        { text: "Look at the people making the rangoli at the bottom. What shapes and colors are inside it?" },
        { text: "What musical instruments can you see on the street?" },
        { text: "Write 1 sentence describing how this festival feels and what sounds you would hear." }
      ]
    }
  ];

  // State
  let scenes = [];
  let currentSceneIndex = -1;
  let currentQuestions = [];
  let currentQuestionIndex = -1; // -1 = Look-First mode
  let isSheetOpen = false;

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
  const prevBtn = document.getElementById("prev-btn");
  const nextBtn = document.getElementById("next-btn");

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

  function pickRandomQuestions(pool, count) {
    const copy = Array.isArray(pool) ? [...pool] : [];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, Math.min(count, copy.length));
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
    const scene = scenes[index];
    currentQuestions = pickRandomQuestions(scene.questions, QUESTIONS_PER_SCENE);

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

  // 3. One-at-a-Time Question Card in Bottom Sheet
  function startQuestions() {
    stopCountdown();
    setSheetOpen(true);
    currentQuestionIndex = 0;
    renderCurrentQuestion();
  }

  function renderCurrentQuestion() {
    const q = currentQuestions[currentQuestionIndex];
    if (!q) return;

    lookFirstCard.hidden = true;
    questionActiveRow.hidden = false;

    const card = document.createElement("article");
    card.className = "question-card";

    const text = document.createElement("p");
    text.className = "question-text";
    text.textContent = typeof q === "string" ? q : q.text;

    card.append(text);
    questionCardSlot.innerHTML = "";
    questionCardSlot.appendChild(card);

    updateNavigation(currentQuestions.length);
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
      }
    });
  }
});
