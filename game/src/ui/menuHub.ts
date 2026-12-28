import {
  AVATAR_PRESET_IDS,
  DEFAULT_AVATAR_PRESET_ID,
  validateUsernameFormat,
  type AvatarKind,
  type AvatarPresetId,
  type GameModeId,
} from '@shared/index';
import { AudioFX } from '../audio/engine';
import { LORE_CONFIG } from '../config/lore.config';
import { eventBus } from '../core/eventBus';
import { Store } from '../core/store';
import { isGoogleGisConfigured, mountGoogleGisButton, triggerGooglePrompt } from '../online/googleGis';
import { BackendApiError } from '../online/ports';
import {
  checkUsernameAvailability,
  getOnlineState,
  initOnlineController,
  refreshLeaderboard,
  setLeaderboardMode,
  signInQuickPilot,
  signInWithGoogleToken,
  signOutPilot,
  updatePilotProfile,
} from '../online/onlineController';
import { renderPlayerAvatar } from './avatarSvg';
import { byId } from './dom';
import { fmt } from './hudStore';

let hubInitialized = false;
let gisMounted = false;
let profileModalOpen = false;
let draftAvatarKind: AvatarKind = 'preset';
let draftAvatarPresetId: AvatarPresetId = DEFAULT_AVATAR_PRESET_ID;
let usernameCheckTimer: number | null = null;
let usernameCheckSeq = 0;
let lastUsernameAvailable = true;
let activeMobileTab: 'play' | 'rank' | 'guide' = 'play';

export function isProfileModalOpen(): boolean {
  return profileModalOpen;
}

export function closeProfileModal(): void {
  profileModalOpen = false;
  byId('profileModal')?.classList.add('hidden');
  if (usernameCheckTimer !== null) {
    window.clearTimeout(usernameCheckTimer);
    usernameCheckTimer = null;
  }
}

function setMobileTab(tab: 'play' | 'rank' | 'guide'): void {
  activeMobileTab = tab;
  const card = byId('hubCard');
  if (card) {
    card.dataset.mobileTab = tab;
  }
  const playTab = byId('hubTabPlay');
  const rankTab = byId('hubTabRank');
  const guideTab = byId('hubTabGuide');
  playTab?.classList.toggle('on', tab === 'play');
  playTab?.setAttribute('aria-selected', String(tab === 'play'));
  rankTab?.classList.toggle('on', tab === 'rank');
  rankTab?.setAttribute('aria-selected', String(tab === 'rank'));
  guideTab?.classList.toggle('on', tab === 'guide');
  guideTab?.setAttribute('aria-selected', String(tab === 'guide'));
}

function setUsernameStatus(
  text: string,
  tone: 'ok' | 'warn' | 'err' | 'muted'
): void {
  const el = byId('usernameStatus');
  if (!el) return;
  el.textContent = text;
  el.className = `username-status ${tone}`;
}

function renderProfileAvatarPicker(): void {
  const online = getOnlineState();
  const profile = online.session?.profile;
  const preview = byId('profileAvatarPreview');
  if (preview) {
    renderPlayerAvatar(
      preview,
      draftAvatarKind,
      draftAvatarPresetId,
      profile?.avatarUrl ?? null,
      profile?.username ?? ''
    );
  }

  const grid = byId('avatarGrid');
  if (!grid) return;
  grid.innerHTML = '';

  const copy = LORE_CONFIG.onlineHub.profileModal;

  if (profile?.avatarUrl) {
    const oauthBtn = document.createElement('button');
    oauthBtn.type = 'button';
    const isOauthSel = draftAvatarKind === 'oauth';
    oauthBtn.className = `avatar-opt${isOauthSel ? ' sel' : ''}`;
    oauthBtn.title = copy.googlePhotoLabel;
    oauthBtn.setAttribute('role', 'radio');
    oauthBtn.setAttribute('aria-checked', String(isOauthSel));
    oauthBtn.setAttribute('aria-label', copy.googlePhotoLabel);
    const iconBox = document.createElement('div');
    iconBox.className = 'avatar-opt-img';
    renderPlayerAvatar(iconBox, 'oauth', draftAvatarPresetId, profile.avatarUrl, copy.googlePhotoLabel);
    const label = document.createElement('span');
    label.textContent = copy.googlePhotoLabel;
    oauthBtn.appendChild(iconBox);
    oauthBtn.appendChild(label);
    oauthBtn.addEventListener('click', () => {
      AudioFX.ui();
      draftAvatarKind = 'oauth';
      renderProfileAvatarPicker();
    });
    grid.appendChild(oauthBtn);
  }

  for (const presetId of AVATAR_PRESET_IDS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isSel = draftAvatarKind === 'preset' && draftAvatarPresetId === presetId;
    btn.className = `avatar-opt${isSel ? ' sel' : ''}`;
    btn.title = copy.avatarNames[presetId];
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', String(isSel));
    btn.setAttribute('aria-label', copy.avatarNames[presetId]);
    const iconBox = document.createElement('div');
    iconBox.className = 'avatar-opt-img';
    renderPlayerAvatar(iconBox, 'preset', presetId, null, copy.avatarNames[presetId]);
    const label = document.createElement('span');
    label.textContent = copy.avatarNames[presetId];
    btn.appendChild(iconBox);
    btn.appendChild(label);
    btn.addEventListener('click', () => {
      AudioFX.ui();
      draftAvatarKind = 'preset';
      draftAvatarPresetId = presetId;
      renderProfileAvatarPicker();
    });
    grid.appendChild(btn);
  }
}

function scheduleUsernameCheck(raw: string): void {
  if (usernameCheckTimer !== null) {
    window.clearTimeout(usernameCheckTimer);
    usernameCheckTimer = null;
  }
  const copy = LORE_CONFIG.onlineHub.profileModal;
  const current = getOnlineState().session?.profile.username ?? '';
  const trimmed = raw.trim();
  const saveBtn = byId('saveProfileBtn') as HTMLButtonElement | null;

  if (trimmed.toLowerCase() === current.toLowerCase() && trimmed.length > 0) {
    lastUsernameAvailable = true;
    setUsernameStatus(copy.statusCurrent, 'muted');
    if (saveBtn) saveBtn.disabled = false;
    return;
  }

  const fmtCheck = validateUsernameFormat(trimmed);
  if (!fmtCheck.valid) {
    lastUsernameAvailable = false;
    setUsernameStatus(
      fmtCheck.reason === 'RESERVED' ? copy.statusReserved : copy.statusInvalid,
      'err'
    );
    if (saveBtn) saveBtn.disabled = true;
    return;
  }

  setUsernameStatus(copy.statusChecking, 'muted');
  if (saveBtn) saveBtn.disabled = true;

  const seq = ++usernameCheckSeq;
  usernameCheckTimer = window.setTimeout(async () => {
    try {
      const res = await checkUsernameAvailability(trimmed);
      if (seq !== usernameCheckSeq) return;
      if (res.available) {
        lastUsernameAvailable = true;
        setUsernameStatus(copy.statusAvailable, 'ok');
        if (saveBtn) saveBtn.disabled = false;
      } else {
        lastUsernameAvailable = false;
        const msg =
          res.reason === 'RESERVED'
            ? copy.statusReserved
            : res.reason === 'TAKEN'
              ? copy.statusTaken
              : copy.statusInvalid;
        setUsernameStatus(msg, 'err');
        if (saveBtn) saveBtn.disabled = true;
      }
    } catch {
      if (seq !== usernameCheckSeq) return;
      lastUsernameAvailable = true;
      if (saveBtn) saveBtn.disabled = false;
      setUsernameStatus('', 'muted');
    }
  }, 260);
}

export function openProfileModal(): void {
  const online = getOnlineState();
  const profile = online.session?.profile;
  if (!profile) return;

  profileModalOpen = true;
  draftAvatarKind = profile.avatarKind;
  draftAvatarPresetId = profile.avatarPresetId;

  const input = byId('usernameInput') as HTMLInputElement | null;
  if (input) {
    input.value = profile.username;
    scheduleUsernameCheck(profile.username);
  }
  const errEl = byId('profileError');
  if (errEl) {
    errEl.textContent = '';
    errEl.classList.add('hidden');
  }
  renderProfileAvatarPicker();
  byId('profileModal')?.classList.remove('hidden');
  input?.focus();
}

async function handleSaveProfile(): Promise<void> {
  const input = byId('usernameInput') as HTMLInputElement | null;
  const saveBtn = byId('saveProfileBtn') as HTMLButtonElement | null;
  const errEl = byId('profileError');
  const copy = LORE_CONFIG.onlineHub.profileModal;
  if (!input || !saveBtn || !lastUsernameAvailable) return;

  saveBtn.disabled = true;
  saveBtn.textContent = copy.savingCta;
  if (errEl) errEl.classList.add('hidden');

  try {
    const updated = await updatePilotProfile({
      username: input.value.trim(),
      avatarKind: draftAvatarKind,
      avatarPresetId: draftAvatarPresetId,
    });
    closeProfileModal();
    eventBus.emit('toast:show', {
      year: `@${updated.username}`,
      title: copy.savedToastTitle,
      sub: fmt(copy.savedToastSub, { username: updated.username }),
    });
  } catch (err) {
    if (errEl) {
      errEl.textContent =
        err instanceof BackendApiError && err.code === 'USERNAME_TAKEN'
          ? copy.statusTaken
          : copy.errorGeneric;
      errEl.classList.remove('hidden');
    }
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = copy.saveCta;
  }
}

async function ensureGoogleButtonMounted(): Promise<void> {
  const mount = byId('googleGisMount');
  const fallbackBtn = byId('googleSignInBtn');
  if (!mount || !fallbackBtn) return;

  const online = getOnlineState();
  if (online.session) {
    mount.classList.add('hidden');
    fallbackBtn.classList.add('hidden');
    return;
  }

  const canUseGis = isGoogleGisConfigured() && online.backendMode === 'remote' && online.health.google;
  if (canUseGis) {
    fallbackBtn.classList.add('hidden');
    mount.classList.remove('hidden');
    if (!gisMounted) {
      if (byId('menu')?.classList.contains('hidden')) return;
      gisMounted = await mountGoogleGisButton(mount, async (idToken) => {
        try {
          const res = await signInWithGoogleToken(idToken);
          if (res.isNewPlayer || res.profile.needsProfileSetup) {
            openProfileModal();
          }
        } catch (err) {
          eventBus.emit('toast:show', {
            year: 'AUTH',
            title: LORE_CONFIG.onlineHub.syncBanner.authErrorTitle,
            sub:
              err instanceof BackendApiError && (err.status === 0 || err.status >= 500)
                ? LORE_CONFIG.onlineHub.syncBanner.authErrorUnavailableSub
                : LORE_CONFIG.onlineHub.syncBanner.authErrorSub,
            warn: true,
          });
        }
      });
      if (!gisMounted) {
        mount.classList.add('hidden');
        fallbackBtn.classList.remove('hidden');
      }
    }
  } else {
    mount.classList.add('hidden');
    fallbackBtn.classList.toggle('hidden', online.backendMode !== 'remote');
  }
}

function renderPilotBar(): void {
  const online = getOnlineState();
  const copy = LORE_CONFIG.onlineHub;
  const profile = online.session?.profile ?? null;

  const avatarEl = byId('pilotAvatar');
  const nameEl = byId('pilotName');
  const metaEl = byId('pilotMeta');
  const modePill = byId('hubModePill');
  const editBtn = byId('editProfileBtn');
  const quickBtn = byId('quickPilotBtn');

  if (modePill) {
    modePill.textContent =
      online.backendMode === 'remote' ? copy.onlineModePill : copy.localModePill;
    modePill.classList.toggle('local', online.backendMode !== 'remote');
  }

  if (profile) {
    if (avatarEl) {
      renderPlayerAvatar(
        avatarEl,
        profile.avatarKind,
        profile.avatarPresetId,
        profile.avatarUrl,
        profile.username
      );
    }
    if (nameEl) nameEl.textContent = `@${profile.username}`;
    const bestFlux = profile.bestScores.flux_chase ?? Store.get<number>('best', 0);
    if (metaEl) metaEl.textContent = `${copy.pilotBestLabel}: ${bestFlux.toLocaleString('es')}`;
    editBtn?.classList.remove('hidden');
    quickBtn?.classList.add('hidden');
  } else {
    if (avatarEl) {
      renderPlayerAvatar(avatarEl, 'preset', DEFAULT_AVATAR_PRESET_ID, null, copy.guestTitle);
    }
    if (nameEl) nameEl.textContent = copy.guestTitle;
    if (metaEl) metaEl.textContent = copy.guestHint;
    editBtn?.classList.add('hidden');

    if (quickBtn) {
      const showQuick =
        online.backendMode === 'local_fallback' || online.health.devLogin;
      quickBtn.classList.toggle('hidden', !showQuick);
      quickBtn.textContent =
        online.backendMode === 'local_fallback' ? copy.quickPilotLocalCta : copy.quickPilotCta;
    }
  }

  const arcadeBestEl = byId('arcadeBestSub');
  if (arcadeBestEl) {
    const arcadeBest = Store.get<number>('arcadeBest', 0);
    arcadeBestEl.textContent =
      arcadeBest > 0
        ? `${copy.secondaryArcadeSub} · ${copy.secondaryBestPrefix}: ${arcadeBest.toLocaleString('es')}`
        : copy.secondaryArcadeSub;
  }

  void ensureGoogleButtonMounted();
}

function renderRunSyncBanner(): void {
  const banner = byId('runSyncBanner');
  const textEl = byId('runSyncText');
  const claimBtn = byId('claimScoreGoogleBtn');
  if (!banner || !textEl || !claimBtn) return;

  const online = getOnlineState();
  const copy = LORE_CONFIG.onlineHub.syncBanner;
  const sync = online.runSync;

  claimBtn.classList.add('hidden');
  banner.className = 'sync-banner';

  if (sync.state === 'idle') {
    banner.classList.add('hidden');
    return;
  }

  if (sync.state === 'submitting') {
    textEl.textContent = copy.submitting;
    return;
  }
  if (sync.state === 'synced') {
    const rankStr = sync.result.rank !== null ? String(sync.result.rank) : '—';
    textEl.textContent = sync.result.isNewBest
      ? fmt(copy.newBestRank, {
          rank: rankStr,
          score: sync.result.score.toLocaleString('es'),
        })
      : fmt(copy.recordedRank, { rank: rankStr });
    banner.classList.add(sync.result.isNewBest ? 'ok' : 'info');
    return;
  }
  if (sync.state === 'queued') {
    textEl.textContent = copy.queuedOffline;
    banner.classList.add('warn');
    return;
  }
  if (sync.state === 'guest_claim') {
    textEl.textContent = copy.guestClaimPrompt;
    claimBtn.classList.remove('hidden');
    banner.classList.add('info');
    return;
  }
  textEl.textContent = copy.syncError;
  banner.classList.add('warn');
}

function renderLeaderboardPanel(): void {
  const online = getOnlineState();
  const copy = LORE_CONFIG.onlineHub;
  const mode: GameModeId = online.activeLeaderboardMode;

  const lbFlux = byId('lbTabFlux');
  const lbArcade = byId('lbTabArcade');
  lbFlux?.classList.toggle('on', mode === 'flux_chase');
  lbFlux?.setAttribute('aria-selected', String(mode === 'flux_chase'));
  lbArcade?.classList.toggle('on', mode === 'wild_gunman');
  lbArcade?.setAttribute('aria-selected', String(mode === 'wild_gunman'));

  const notice = byId('lbLocalNotice');
  if (notice) {
    notice.classList.toggle('hidden', online.backendMode === 'remote');
  }

  const listEl = byId('leaderboardList');
  const selfEl = byId('leaderboardSelf');
  if (!listEl || !selfEl) return;

  const board = online.leaderboards[mode];
  if (online.leaderboardLoading && !board) {
    listEl.innerHTML = `<div class="lb-empty">${copy.lbLoading}</div>`;
    return;
  }
  if (online.leaderboardError && !board) {
    listEl.innerHTML = `<div class="lb-empty">${copy.lbError}</div>`;
    return;
  }
  if (!board || board.entries.length === 0) {
    listEl.innerHTML = `<div class="lb-empty">${copy.lbEmpty}</div>`;
  } else {
    listEl.innerHTML = '';
    const viewerId = online.session?.profile.id ?? null;
    for (const entry of board.entries) {
      const row = document.createElement('div');
      row.className = `lb-row${entry.playerId === viewerId ? ' me' : ''}${entry.rank <= 3 ? ` top${entry.rank}` : ''}`;

      const rankEl = document.createElement('span');
      rankEl.className = 'lb-rank mono';
      rankEl.textContent = `#${entry.rank}`;

      const av = document.createElement('div');
      av.className = 'lb-avatar';
      renderPlayerAvatar(av, entry.avatarKind, entry.avatarPresetId, entry.avatarUrl, entry.username);

      const userWrap = document.createElement('div');
      userWrap.className = 'lb-user';
      const uname = document.createElement('span');
      uname.className = 'lb-name';
      uname.textContent = `@${entry.username}`;
      const plat = document.createElement('span');
      plat.className = `lb-plat plat-${entry.platform}`;
      plat.textContent = copy.platformLabels[entry.platform];
      userWrap.appendChild(uname);
      userWrap.appendChild(plat);

      const scoreEl = document.createElement('span');
      scoreEl.className = 'lb-score mono';
      scoreEl.textContent = entry.score.toLocaleString('es');

      row.appendChild(rankEl);
      row.appendChild(av);
      row.appendChild(userWrap);
      row.appendChild(scoreEl);
      listEl.appendChild(row);
    }
  }

  if (!online.session) {
    selfEl.textContent = copy.lbGuestRankHint;
  } else if (board?.viewerEntry) {
    selfEl.textContent = `${copy.lbYourRankTitle}: #${board.viewerEntry.rank} · @${board.viewerEntry.username} · ${board.viewerEntry.score.toLocaleString('es')}`;
  } else {
    selfEl.textContent = copy.lbNoScoreYet;
  }
}

function renderAll(): void {
  renderPilotBar();
  renderRunSyncBanner();
  renderLeaderboardPanel();
}

async function handleQuickSignIn(): Promise<void> {
  try {
    const res = await signInQuickPilot();
    if (res.isNewPlayer || res.profile.needsProfileSetup) {
      openProfileModal();
    }
  } catch (err) {
    eventBus.emit('toast:show', {
      year: 'AUTH',
      title: LORE_CONFIG.onlineHub.syncBanner.authErrorTitle,
      sub:
        err instanceof BackendApiError && (err.status === 0 || err.status >= 500)
          ? LORE_CONFIG.onlineHub.syncBanner.authErrorUnavailableSub
          : LORE_CONFIG.onlineHub.syncBanner.authErrorSub,
      warn: true,
    });
  }
}

export function initMenuHub(): void {
  if (hubInitialized) return;
  hubInitialized = true;

  setMobileTab(activeMobileTab);
  eventBus.on('online:updated', renderAll);
  eventBus.on('menu:render', renderAll);
  eventBus.on('mode:changed', ({ next }) => {
    if (next === 'TITLE' || next === 'OVER') renderAll();
  });

  byId('hubTabPlay')?.addEventListener('click', () => {
    AudioFX.ui();
    setMobileTab('play');
  });
  byId('hubTabRank')?.addEventListener('click', () => {
    AudioFX.ui();
    setMobileTab('rank');
    void refreshLeaderboard();
  });
  byId('hubTabGuide')?.addEventListener('click', () => {
    AudioFX.ui();
    setMobileTab('guide');
  });

  byId('googleSignInBtn')?.addEventListener('click', () => {
    AudioFX.ui();
    const online = getOnlineState();
    if (isGoogleGisConfigured() && online.backendMode === 'remote' && online.health.google) {
      triggerGooglePrompt();
      return;
    }
    eventBus.emit('toast:show', {
      year: 'OAUTH',
      title: LORE_CONFIG.onlineHub.syncBanner.googleNotConfigured,
      sub: LORE_CONFIG.onlineHub.guestHint,
      warn: true,
    });
  });

  byId('quickPilotBtn')?.addEventListener('click', () => {
    AudioFX.ui();
    void handleQuickSignIn();
  });

  byId('claimScoreGoogleBtn')?.addEventListener('click', () => {
    AudioFX.ui();
    const online = getOnlineState();
    if (isGoogleGisConfigured() && online.backendMode === 'remote' && online.health.google) {
      triggerGooglePrompt();
      return;
    }
    if (online.backendMode === 'local_fallback' || online.health.devLogin) {
      void handleQuickSignIn();
      return;
    }
    eventBus.emit('toast:show', {
      year: 'OAUTH',
      title: LORE_CONFIG.onlineHub.syncBanner.googleNotConfigured,
      sub: LORE_CONFIG.onlineHub.guestHint,
      warn: true,
    });
  });

  byId('editProfileBtn')?.addEventListener('click', () => {
    AudioFX.ui();
    openProfileModal();
  });

  byId('closeProfileBtn')?.addEventListener('click', () => {
    AudioFX.ui();
    closeProfileModal();
  });

  byId('profileModal')?.addEventListener('click', (ev) => {
    if (ev.target === byId('profileModal')) {
      closeProfileModal();
    }
  });

  byId('signOutBtn')?.addEventListener('click', () => {
    AudioFX.ui();
    signOutPilot();
    closeProfileModal();
  });

  byId('saveProfileBtn')?.addEventListener('click', () => {
    AudioFX.ui();
    void handleSaveProfile();
  });

  byId('usernameInput')?.addEventListener('input', (ev) => {
    const target = ev.target as HTMLInputElement;
    scheduleUsernameCheck(target.value);
  });

  byId('lbTabFlux')?.addEventListener('click', () => {
    AudioFX.ui();
    setLeaderboardMode('flux_chase');
  });
  byId('lbTabArcade')?.addEventListener('click', () => {
    AudioFX.ui();
    setLeaderboardMode('wild_gunman');
  });
  byId('lbRefreshBtn')?.addEventListener('click', () => {
    AudioFX.ui();
    void refreshLeaderboard();
  });

  renderAll();
  void initOnlineController();
}
