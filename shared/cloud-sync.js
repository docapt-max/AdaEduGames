(() => {
  'use strict';

  const SDK_CDN_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.min.js';
  const STORAGE_KEYS = {
    ACTIVE_PLAYER: 'adae_active_player_id',
    PENDING_SESSIONS: 'adae_pending_sessions_v1',
    PENDING_SETTINGS: 'adae_pending_settings_v1',
    LOCAL_SETTINGS_PREFIX: 'adae_settings_'
  };

  const GAME_META = {
    'greater-lesser': { title: 'Greater or Lesser', icon: '⚖️', path: 'games/greater-lesser/index.html' },
    'swap-n-add': { title: 'Swap n Add', icon: '🔀', path: 'games/swap-n-add/index.html' },
    'count-up': { title: 'Count Up', icon: '🔢', path: 'games/count-up/index.html' },
    'number-names': { title: 'Number Names', icon: '📝', path: 'games/number-names/index.html' },
    'addition': { title: 'Addition', icon: '➕', path: 'games/addition/index.html' },
    'subtraction': { title: 'Subtraction', icon: '➖', path: 'games/subtraction/index.html' },
    'multiplication': { title: 'Multiplication', icon: '✖️', path: 'games/multiplication/index.html' },
    'pronouns': { title: 'Pronouns Game', icon: '💬', path: 'games/pronouns/index.html' },
    'pictalk': { title: 'PicTalk', icon: '🖼️', path: 'games/pictalk/index.html' }
  };

  const AVATAR_OPTIONS = ['🦉', '🦊', '🐼', '🦁', '🐸', '🦋', '🚀', '🌟', '🐢', '🦄'];

  let supabaseClient = null;
  let currentSession = null;
  let currentUser = null;
  let playersList = [];
  let activePlayer = null;
  let initPromise = null;
  let flushingQueue = false;
  const listeners = new Set();

  function safeReadStorage(key, fallback = null) {
    try {
      const val = window.localStorage.getItem(key);
      return val === null ? fallback : val;
    } catch {
      return fallback;
    }
  }

  function safeWriteStorage(key, value) {
    try {
      if (value === null || value === undefined) {
        window.localStorage.removeItem(key);
      } else {
        window.localStorage.setItem(key, value);
      }
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }

  function safeReadJson(key, fallback) {
    const raw = safeReadStorage(key, null);
    if (!raw) return fallback;
    try {
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDuration(ms) {
    const totalSec = Math.max(0, Math.round((Number(ms) || 0) / 1000));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    if (mins === 0) return `${secs}s`;
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  }

  function notifyListeners() {
    const snapshot = getAuthSnapshot();
    listeners.forEach((cb) => {
      try {
        cb(snapshot);
      } catch (err) {
        console.warn('CloudSync listener error:', err);
      }
    });
  }

  function getAuthSnapshot() {
    return {
      isConfigured: Boolean(window.ADAE_SUPABASE_CONFIG?.url && window.ADAE_SUPABASE_CONFIG?.publishableKey),
      isSignedIn: Boolean(currentUser && currentSession),
      user: currentUser,
      session: currentSession,
      players: [...playersList],
      activePlayer: activePlayer ? { ...activePlayer } : null
    };
  }

  function loadSdkScriptIfMissing() {
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      const existing = document.querySelector(`script[src="${SDK_CDN_URL}"]`);
      if (existing) {
        existing.addEventListener('load', () => resolve(Boolean(window.supabase?.createClient)), { once: true });
        existing.addEventListener('error', () => resolve(false), { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = SDK_CDN_URL;
      script.async = true;
      script.onload = () => resolve(Boolean(window.supabase?.createClient));
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
    });
  }

  async function ensureClient() {
    if (supabaseClient) return supabaseClient;
    const cfg = window.ADAE_SUPABASE_CONFIG;
    if (!cfg || !cfg.url || !cfg.publishableKey) return null;

    const loaded = await loadSdkScriptIfMissing();
    if (!loaded || !window.supabase?.createClient) return null;

    supabaseClient = window.supabase.createClient(cfg.url, cfg.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce'
      }
    });
    return supabaseClient;
  }

  function cleanOAuthParamsFromUrl() {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('code') || url.searchParams.has('state')) {
        url.searchParams.delete('code');
        url.searchParams.delete('state');
        const cleaned = url.pathname + (url.searchParams.toString() ? `?${url.searchParams.toString()}` : '') + url.hash;
        window.history.replaceState({}, document.title, cleaned);
      }
    } catch {
      // Ignore URL cleanup errors
    }
  }

  function deriveDefaultPlayerName(user) {
    const metaName = user?.user_metadata?.full_name || user?.user_metadata?.name;
    if (metaName && String(metaName).trim()) {
      return String(metaName).trim().slice(0, 40);
    }
    const emailPrefix = user?.email ? String(user.email).split('@')[0] : 'Player 1';
    return emailPrefix.trim().slice(0, 40) || 'Player 1';
  }

  async function loadPlayersForUser(user) {
    if (!supabaseClient || !user) {
      playersList = [];
      activePlayer = null;
      return [];
    }

    const { data, error } = await supabaseClient
      .from('players')
      .select('id, display_name, avatar, is_default, created_at')
      .eq('user_id', user.id)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: true });

    if (error) {
      console.warn('CloudSync could not load players:', error.message);
      return playersList;
    }

    let rows = data || [];
    if (rows.length === 0) {
      const defaultName = deriveDefaultPlayerName(user);
      const { data: inserted, error: insertErr } = await supabaseClient
        .from('players')
        .insert({
          user_id: user.id,
          display_name: defaultName,
          avatar: '🦉',
          is_default: true
        })
        .select('id, display_name, avatar, is_default, created_at')
        .single();

      if (!insertErr && inserted) {
        rows = [inserted];
      } else {
        // Handle potential race if another tab inserted concurrently
        const retry = await supabaseClient
          .from('players')
          .select('id, display_name, avatar, is_default, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: true });
        rows = retry.data || [];
      }
    }

    playersList = rows;
    const savedId = safeReadStorage(STORAGE_KEYS.ACTIVE_PLAYER, null);
    activePlayer = rows.find((p) => p.id === savedId) || rows[0] || null;
    if (activePlayer) {
      safeWriteStorage(STORAGE_KEYS.ACTIVE_PLAYER, activePlayer.id);
    }
    return rows;
  }

  async function syncAuthState(session) {
    currentSession = session || null;
    currentUser = session?.user || null;
    if (currentUser) {
      await loadPlayersForUser(currentUser);
      await flushPendingSettings();
      void flushPendingSessions();
    } else {
      playersList = [];
      activePlayer = null;
    }
    notifyListeners();
  }

  async function init() {
    if (initPromise) return initPromise;

    initPromise = (async () => {
      const client = await ensureClient();
      if (!client) {
        notifyListeners();
        return getAuthSnapshot();
      }

      client.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_IN') {
          cleanOAuthParamsFromUrl();
        }
        // Defer DB calls out of the Auth lock callback
        setTimeout(() => {
          void syncAuthState(session);
        }, 0);
      });

      const { data: sessionData } = await client.auth.getSession();
      let session = sessionData?.session || null;

      if (session) {
        // Validate active token server-side when online
        const { data: userData, error: userErr } = await client.auth.getUser();
        if (!userErr && userData?.user) {
          session = { ...session, user: userData.user };
        } else if (userErr && userErr.status && userErr.status >= 400 && userErr.status < 500) {
          session = null;
        }
      }

      cleanOAuthParamsFromUrl();
      await syncAuthState(session);
      return getAuthSnapshot();
    })();

    return initPromise;
  }

  async function signInWithGoogle(redirectUrl) {
    const client = await ensureClient();
    if (!client) {
      return { error: new Error('Supabase client is not configured.') };
    }
    const targetRedirect = redirectUrl || `${window.location.origin}${window.location.pathname}`;
    return client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: targetRedirect,
        queryParams: {
          prompt: 'select_account'
        }
      }
    });
  }

  async function signOut() {
    const client = await ensureClient();
    if (!client) return { error: null };
    const res = await client.auth.signOut();
    await syncAuthState(null);
    return res;
  }

  function setActivePlayer(playerId) {
    const found = playersList.find((p) => p.id === playerId);
    if (!found) return null;
    activePlayer = found;
    safeWriteStorage(STORAGE_KEYS.ACTIVE_PLAYER, found.id);
    notifyListeners();
    return { ...found };
  }

  async function createPlayer(displayName, avatar = '🦉') {
    await init();
    if (!supabaseClient || !currentUser) {
      return { error: new Error('Sign in required to create a player profile.') };
    }
    const trimmed = String(displayName || '').trim().slice(0, 40);
    if (!trimmed) {
      return { error: new Error('Please enter a player name.') };
    }
    const safeAvatar = AVATAR_OPTIONS.includes(avatar) ? avatar : '🦉';

    const { data, error } = await supabaseClient
      .from('players')
      .insert({
        user_id: currentUser.id,
        display_name: trimmed,
        avatar: safeAvatar,
        is_default: playersList.length === 0
      })
      .select('id, display_name, avatar, is_default, created_at')
      .single();

    if (error) return { error };
    await loadPlayersForUser(currentUser);
    setActivePlayer(data.id);
    return { data };
  }

  async function updatePlayer(playerId, updates) {
    await init();
    if (!supabaseClient || !currentUser) return { error: new Error('Sign in required.') };
    const payload = { updated_at: new Date().toISOString() };
    if (updates.displayName !== undefined) {
      const trimmed = String(updates.displayName).trim().slice(0, 40);
      if (!trimmed) return { error: new Error('Name cannot be empty.') };
      payload.display_name = trimmed;
    }
    if (updates.avatar !== undefined && AVATAR_OPTIONS.includes(updates.avatar)) {
      payload.avatar = updates.avatar;
    }

    const { data, error } = await supabaseClient
      .from('players')
      .update(payload)
      .eq('id', playerId)
      .eq('user_id', currentUser.id)
      .select('id, display_name, avatar, is_default, created_at')
      .single();

    if (error) return { error };
    await loadPlayersForUser(currentUser);
    notifyListeners();
    return { data };
  }

  async function deletePlayer(playerId) {
    await init();
    if (!supabaseClient || !currentUser) return { error: new Error('Sign in required.') };
    if (playersList.length <= 1) {
      return { error: new Error('At least one player profile must remain.') };
    }
    const { error } = await supabaseClient
      .from('players')
      .delete()
      .eq('id', playerId)
      .eq('user_id', currentUser.id);

    if (error) return { error };
    await loadPlayersForUser(currentUser);
    notifyListeners();
    return { error: null };
  }

  // Settings sync (offline queue + non-blocking upsert)
  function readPendingSettings() {
    const map = safeReadJson(STORAGE_KEYS.PENDING_SETTINGS, {});
    return (map && typeof map === 'object' && !Array.isArray(map)) ? map : {};
  }

  function writePendingSettings(map) {
    safeWriteStorage(STORAGE_KEYS.PENDING_SETTINGS, JSON.stringify(map || {}));
  }

  async function flushPendingSettings() {
    if (!supabaseClient || !currentUser || !activePlayer) return;
    const pending = readPendingSettings();
    const gameIds = Object.keys(pending);
    if (gameIds.length === 0) return;

    const remaining = { ...pending };
    for (const gid of gameIds) {
      const entry = pending[gid];
      if (!entry || typeof entry.settings !== 'object') {
        delete remaining[gid];
        continue;
      }
      const { error } = await supabaseClient
        .from('game_settings')
        .upsert({
          user_id: currentUser.id,
          player_id: activePlayer.id,
          game_id: gid,
          settings: entry.settings,
          updated_at: entry.updatedAt || new Date().toISOString()
        }, { onConflict: 'player_id,game_id' });
      if (!error) {
        delete remaining[gid];
      }
    }
    writePendingSettings(remaining);
  }

  async function loadSettings(gameId, onRemoteSettings) {
    await init();
    if (!supabaseClient || !currentUser || !activePlayer) return null;

    await flushPendingSettings();

    const { data, error } = await supabaseClient
      .from('game_settings')
      .select('settings, updated_at')
      .eq('player_id', activePlayer.id)
      .eq('game_id', gameId)
      .maybeSingle();

    if (error) {
      console.warn(`CloudSync loadSettings(${gameId}) failed:`, error.message);
      return null;
    }

    if (data && data.settings && typeof onRemoteSettings === 'function') {
      onRemoteSettings(data.settings);
    }
    return data?.settings || null;
  }

  async function saveSettings(gameId, settingsObj) {
    const cleanSettings = settingsObj || {};
    const nowIso = new Date().toISOString();
    safeWriteStorage(`${STORAGE_KEYS.LOCAL_SETTINGS_PREFIX}${gameId}`, JSON.stringify(cleanSettings));

    const pending = readPendingSettings();
    pending[gameId] = { settings: cleanSettings, updatedAt: nowIso };
    writePendingSettings(pending);

    await init();
    if (!supabaseClient || !currentUser || !activePlayer) return { synced: false, queued: true };

    const { error } = await supabaseClient
      .from('game_settings')
      .upsert({
        user_id: currentUser.id,
        player_id: activePlayer.id,
        game_id: gameId,
        settings: cleanSettings,
        updated_at: nowIso
      }, { onConflict: 'player_id,game_id' });

    if (error) {
      console.warn(`CloudSync saveSettings(${gameId}) failed:`, error.message);
      return { synced: false, queued: true, error };
    }

    const after = readPendingSettings();
    if (after[gameId] && after[gameId].updatedAt === nowIso) {
      delete after[gameId];
      writePendingSettings(after);
    }
    return { synced: true };
  }

  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('online', () => {
      void flushPendingSettings();
      void flushPendingSessions();
    });
  }

  async function upsertHighScoreRecord(entry) {
    const { playerId, userId, gameId, modeKey, score, totalRounds, accuracyPct, durationMs, playedAt } = entry;

    const { data: existing, error: fetchErr } = await supabaseClient
      .from('game_high_scores')
      .select('*')
      .eq('player_id', playerId)
      .eq('game_id', gameId)
      .eq('mode_key', modeKey)
      .maybeSingle();

    if (fetchErr) {
      console.warn('CloudSync high score fetch error:', fetchErr.message);
      return { isNewBestScore: false, isNewFastestTime: false };
    }

    if (!existing) {
      const { error: insErr } = await supabaseClient
        .from('game_high_scores')
        .insert({
          user_id: userId,
          player_id: playerId,
          game_id: gameId,
          mode_key: modeKey,
          best_score: score,
          best_total_rounds: totalRounds,
          best_accuracy_pct: accuracyPct,
          fastest_duration_ms: durationMs,
          games_played: 1,
          last_played_at: playedAt,
          updated_at: playedAt
        });
      if (insErr) console.warn('CloudSync high score insert error:', insErr.message);
      return { isNewBestScore: score > 0, isNewFastestTime: true };
    }

    const prevAcc = Number(existing.best_accuracy_pct) || 0;
    const prevScore = Number(existing.best_score) || 0;
    const prevFastest = Number(existing.fastest_duration_ms) || 0;

    const isBetterAccuracy = accuracyPct > prevAcc || (accuracyPct === prevAcc && score > prevScore);
    const isFaster = durationMs > 0 && (prevFastest === 0 || (accuracyPct >= prevAcc && durationMs < prevFastest));

    const { error: updErr } = await supabaseClient
      .from('game_high_scores')
      .update({
        best_score: isBetterAccuracy ? score : prevScore,
        best_total_rounds: isBetterAccuracy ? totalRounds : existing.best_total_rounds,
        best_accuracy_pct: Math.max(prevAcc, accuracyPct),
        fastest_duration_ms: isFaster ? durationMs : prevFastest,
        games_played: (Number(existing.games_played) || 0) + 1,
        last_played_at: playedAt,
        updated_at: playedAt
      })
      .eq('id', existing.id)
      .eq('user_id', userId);

    if (updErr) console.warn('CloudSync high score update error:', updErr.message);
    return { isNewBestScore: isBetterAccuracy, isNewFastestTime: isFaster };
  }

  function queuePendingSession(payload) {
    const queue = safeReadJson(STORAGE_KEYS.PENDING_SESSIONS, []);
    queue.push(payload);
    if (queue.length > 50) queue.splice(0, queue.length - 50);
    safeWriteStorage(STORAGE_KEYS.PENDING_SESSIONS, JSON.stringify(queue));
  }

  async function flushPendingSessions() {
    if (flushingQueue || !supabaseClient || !currentUser || !activePlayer) return;
    const queue = safeReadJson(STORAGE_KEYS.PENDING_SESSIONS, []);
    if (!Array.isArray(queue) || queue.length === 0) return;

    flushingQueue = true;
    const remaining = [];
    try {
      for (const item of queue) {
        const targetPlayerId = playersList.some((p) => p.id === item.playerId) ? item.playerId : activePlayer.id;
        const { error } = await supabaseClient.from('game_sessions').insert({
          user_id: currentUser.id,
          player_id: targetPlayerId,
          game_id: item.gameId,
          level_label: item.levelLabel,
          mode_key: item.modeKey,
          config: item.config,
          score: item.score,
          total_rounds: item.totalRounds,
          accuracy_pct: item.accuracyPct,
          duration_ms: item.durationMs,
          avg_round_ms: item.avgRoundMs,
          rounds_log: item.roundsLog,
          played_at: item.playedAt
        });

        if (error) {
          remaining.push(item);
        } else {
          await upsertHighScoreRecord({ ...item, playerId: targetPlayerId, userId: currentUser.id });
        }
      }
      safeWriteStorage(STORAGE_KEYS.PENDING_SESSIONS, JSON.stringify(remaining));
    } finally {
      flushingQueue = false;
    }
  }

  async function recordSession(raw) {
    const totalRounds = Math.max(1, Math.round(Number(raw.totalRounds) || 1));
    const score = Math.max(0, Math.min(totalRounds, Math.round(Number(raw.score) || 0)));
    const accuracyPct = Number(((score / totalRounds) * 100).toFixed(2));
    const durationMs = Math.max(0, Math.round(Number(raw.durationMs) || 0));
    const avgRoundMs = Math.max(0, Math.round(durationMs / totalRounds));
    const playedAt = raw.playedAt || new Date().toISOString();

    const payload = {
      gameId: String(raw.gameId || 'unknown'),
      levelLabel: String(raw.levelLabel || 'default').slice(0, 80),
      modeKey: String(raw.modeKey || 'default').slice(0, 80),
      config: raw.config || {},
      score,
      totalRounds,
      accuracyPct,
      durationMs,
      avgRoundMs,
      roundsLog: Array.isArray(raw.roundsLog) ? raw.roundsLog.slice(0, 100) : [],
      playedAt
    };

    await init();
    if (!supabaseClient || !currentUser || !activePlayer) {
      queuePendingSession(payload);
      return { synced: false, queued: true, durationMs, accuracyPct, isNewBestScore: false, isNewFastestTime: false };
    }

    const { error } = await supabaseClient.from('game_sessions').insert({
      user_id: currentUser.id,
      player_id: activePlayer.id,
      game_id: payload.gameId,
      level_label: payload.levelLabel,
      mode_key: payload.modeKey,
      config: payload.config,
      score: payload.score,
      total_rounds: payload.totalRounds,
      accuracy_pct: payload.accuracyPct,
      duration_ms: payload.durationMs,
      avg_round_ms: payload.avgRoundMs,
      rounds_log: payload.roundsLog,
      played_at: payload.playedAt
    });

    if (error) {
      console.warn('CloudSync recordSession failed, queued offline:', error.message);
      queuePendingSession({ ...payload, playerId: activePlayer.id });
      return { synced: false, queued: true, durationMs, accuracyPct, isNewBestScore: false, isNewFastestTime: false };
    }

    const badges = await upsertHighScoreRecord({
      ...payload,
      playerId: activePlayer.id,
      userId: currentUser.id
    });

    return { synced: true, queued: false, durationMs, accuracyPct, ...badges };
  }

  function createSessionTracker(gameId) {
    let sessionStartedAt = performance.now();
    let roundStartedAt = performance.now();
    let roundLogs = [];
    let finished = false;

    return {
      startSession() {
        sessionStartedAt = performance.now();
        roundStartedAt = sessionStartedAt;
        roundLogs = [];
        finished = false;
      },
      markRoundStart() {
        roundStartedAt = performance.now();
      },
      recordRound(entry) {
        const now = performance.now();
        const elapsedMs = Math.max(0, Math.round(now - roundStartedAt));
        roundStartedAt = now;
        roundLogs.push({
          ...entry,
          duration_ms: elapsedMs
        });
      },
      async finishSession(summary) {
        if (finished) return null;
        finished = true;
        const durationMs = Math.max(0, Math.round(performance.now() - sessionStartedAt));
        return recordSession({
          gameId,
          levelLabel: summary.levelLabel,
          modeKey: summary.modeKey,
          config: summary.config,
          score: summary.score,
          totalRounds: summary.totalRounds,
          durationMs,
          roundsLog: Array.isArray(summary.roundsLog) ? summary.roundsLog : roundLogs
        });
      }
    };
  }

  async function fetchProgressSummary(limit = 40) {
    await init();
    if (!supabaseClient || !currentUser || !activePlayer) {
      return { highScores: [], sessions: [], settings: [] };
    }

    const [hsRes, sessRes, cfgRes] = await Promise.all([
      supabaseClient
        .from('game_high_scores')
        .select('*')
        .eq('player_id', activePlayer.id)
        .order('last_played_at', { ascending: false }),
      supabaseClient
        .from('game_sessions')
        .select('*')
        .eq('player_id', activePlayer.id)
        .order('played_at', { ascending: false })
        .limit(limit),
      supabaseClient
        .from('game_settings')
        .select('*')
        .eq('player_id', activePlayer.id)
    ]);

    return {
      highScores: hsRes.data || [],
      sessions: sessRes.data || [],
      settings: cfgRes.data || []
    };
  }

  // Protected-route auth guard for client pages (e.g. progress.html)
  async function requireAuth(handlers = {}) {
    const snapshot = await init();
    if (typeof handlers.onState === 'function') {
      handlers.onState(snapshot);
    }
    return subscribe((nextSnapshot) => {
      if (typeof handlers.onState === 'function') {
        handlers.onState(nextSnapshot);
      }
    });
  }

  function subscribe(callback) {
    listeners.add(callback);
    return () => listeners.delete(callback);
  }

  // Optional tiny floating sync badge inside any game's score card
  function appendScoreCardStats(modalEl, syncPromise, fallbackDurationMs) {
    if (!modalEl) return;
    const card = modalEl.querySelector('.summary-modal, .animate-popIn, [style*="shapePopIn"]') || modalEl.firstElementChild;
    if (!card) return;

    const existingPill = card.querySelector('.adae-cloud-stats-pill');
    if (existingPill) existingPill.remove();

    const pill = document.createElement('div');
    pill.className = 'adae-cloud-stats-pill text-xs font-bold text-indigo-200 bg-slate-900/75 border border-slate-700 rounded-2xl py-2 px-3 mb-4 flex flex-wrap items-center justify-center gap-2';
    pill.innerHTML = `<span>⏱️ Time: <b>${formatDuration(fallbackDurationMs)}</b></span><span class="text-slate-500">•</span><span class="text-slate-300">Syncing…</span>`;

    const actions = card.querySelector('.flex.flex-col');
    if (actions && actions.parentNode === card) {
      card.insertBefore(pill, actions);
    } else {
      card.appendChild(pill);
    }

    Promise.resolve(syncPromise).then((res) => {
      if (!res) return;
      const parts = [`<span>⏱️ Time: <b>${formatDuration(res.durationMs ?? fallbackDurationMs)}</b></span>`];
      if (res.synced) {
        parts.push('<span class="text-emerald-300">☁️ Saved</span>');
      } else {
        parts.push('<span class="text-amber-300">💾 Saved offline (sign in on Hub to sync)</span>');
      }
      if (res.isNewBestScore) {
        parts.push('<span class="text-yellow-300 font-black">🏆 New High Score!</span>');
      }
      if (res.isNewFastestTime && !res.isNewBestScore) {
        parts.push('<span class="text-sky-300 font-black">⚡ Fastest Time!</span>');
      }
      pill.innerHTML = parts.join('<span class="text-slate-500">•</span>');
    });
  }

  window.CloudSync = {
    GAME_META,
    AVATAR_OPTIONS,
    init,
    getSnapshot: getAuthSnapshot,
    subscribe,
    signInWithGoogle,
    signOut,
    setActivePlayer,
    createPlayer,
    updatePlayer,
    deletePlayer,
    loadSettings,
    saveSettings,
    recordSession,
    createSessionTracker,
    fetchProgressSummary,
    requireAuth,
    appendScoreCardStats,
    formatDuration,
    escapeHtml
  };

  // Start initializing session early on page load
  void init();
})();
