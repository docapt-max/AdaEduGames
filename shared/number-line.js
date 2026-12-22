(() => {
  'use strict';

  function createNumberLineController({ containerEl, toggleBtnEl, initialVisible = true, onToggle }) {
    let userVisible = Boolean(initialVisible);
    let hiddenForResult = false;
    let activeDigit = null;

    function renderTicks() {
      if (!containerEl) return;
      const stopsHtml = Array.from({ length: 10 }, (_, n) => `
        <button type="button" data-nl-digit="${n}"
          class="number-line-stop group flex flex-col items-center justify-end focus:outline-none cursor-pointer"
          aria-label="Number ${n}">
          <span class="number-line-num">${n}</span>
          <span class="number-line-tick" aria-hidden="true"></span>
        </button>
      `).join('');

      containerEl.innerHTML = `
        <div class="number-line-inner">
          <div class="number-line-axis" aria-hidden="true"></div>
          <div class="number-line-stops">${stopsHtml}</div>
        </div>
      `;

      containerEl.querySelectorAll('[data-nl-digit]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = Number(btn.getAttribute('data-nl-digit'));
          activeDigit = activeDigit === val ? null : val;
          syncHighlight();
        });
      });
    }

    function syncHighlight() {
      if (!containerEl) return;
      containerEl.querySelectorAll('[data-nl-digit]').forEach((btn) => {
        const val = Number(btn.getAttribute('data-nl-digit'));
        btn.classList.toggle('is-highlighted', activeDigit === val);
      });
    }

    function syncUI() {
      const shouldShow = userVisible && !hiddenForResult;
      if (containerEl) {
        containerEl.classList.toggle('is-hidden-keep-space', !shouldShow);
        containerEl.setAttribute('aria-hidden', shouldShow ? 'false' : 'true');
      }
      if (toggleBtnEl) {
        toggleBtnEl.classList.toggle('is-active', userVisible);
        toggleBtnEl.classList.toggle('is-hidden-keep-space', hiddenForResult);
        toggleBtnEl.setAttribute('aria-pressed', userVisible ? 'true' : 'false');
        toggleBtnEl.title = userVisible ? 'Number Line (0–9): On' : 'Number Line (0–9): Off';
      }
    }

    function setUserVisible(nextVisible, triggerCallback = false) {
      userVisible = Boolean(nextVisible);
      syncUI();
      if (triggerCallback && typeof onToggle === 'function') {
        onToggle(userVisible);
      }
    }

    function toggle() {
      setUserVisible(!userVisible, true);
    }

    function hideForResult() {
      hiddenForResult = true;
      syncUI();
    }

    function restoreForNextQuestion() {
      hiddenForResult = false;
      activeDigit = null;
      syncHighlight();
      syncUI();
    }

    renderTicks();
    syncUI();

    return {
      isUserVisible: () => userVisible,
      setUserVisible,
      toggle,
      hideForResult,
      restoreForNextQuestion
    };
  }

  window.NumberLineHelper = {
    create: createNumberLineController
  };
})();
