import { LORE_CONFIG } from '../config/lore.config';
import { G } from '../core/state';
import { $ } from './dom';

/** Syncs the on-screen hint text to the active input mode (pointer vs touch trackpad). */
export function syncInputHint(): void {
  $('hint').textContent =
    G.inputMode === 'touch' ? LORE_CONFIG.hudLabels.hintTouch : LORE_CONFIG.hudLabels.hint;
  const voyHint = document.getElementById('voyageHint');
  if (voyHint) {
    voyHint.textContent =
      G.inputMode === 'touch' ? LORE_CONFIG.voyage.hintTouch : LORE_CONFIG.voyage.hint;
  }
}

/** Hydrates all static DOM text, tooltips, and document.title from LORE_CONFIG at startup. */
export function hydrateUI(): void {
  document.title = LORE_CONFIG.appTitle;

  $('lblScore').textContent = LORE_CONFIG.hudLabels.score;
  $('lblCombo').textContent = LORE_CONFIG.hudLabels.combo;
  $('eraBtn').title = LORE_CONFIG.hudLabels.eraChipTitle;

  $('panelTitle').textContent = LORE_CONFIG.panelTitle;
  $('lblNavDest').textContent = LORE_CONFIG.panelRows.destination;
  $('lblNavOrig').textContent = LORE_CONFIG.panelRows.present;
  $('lblNavLast').textContent = LORE_CONFIG.panelRows.lastDeparture;
  $('lblLogbook').textContent = LORE_CONFIG.hudLabels.logbookTitle;

  $('lblSpeedUnit').textContent = LORE_CONFIG.hudLabels.speedUnit;
  $('lblGear').textContent = LORE_CONFIG.hudLabels.gear;
  $('lblRpm').textContent = LORE_CONFIG.hudLabels.rpm;
  $('cellsBox').title = LORE_CONFIG.fuelHudLabel;
  $('muteBtn').title = LORE_CONFIG.hudLabels.muteTitle;
  const homeMuteBtn = document.getElementById('homeMuteBtn');
  if (homeMuteBtn) homeMuteBtn.title = LORE_CONFIG.hudLabels.muteTitle;

  syncInputHint();
  $('paperLabel').textContent = LORE_CONFIG.hudLabels.paperLabel;
  $('skipBtnLabel').textContent = LORE_CONFIG.hudLabels.skipIntro;
  $('skipBtnKey').textContent = LORE_CONFIG.hudLabels.skipKey;

  const tips = LORE_CONFIG.menuTips;
  for (let i = 0; i < 3; i++) {
    const tEl = $(`tip${i}Title`);
    tEl.textContent = tips[i].title;
    tEl.style.color = tips[i].color;
    $(`tip${i}Body`).textContent = tips[i].body;
  }

  $('lblStatScore').textContent = LORE_CONFIG.hudLabels.statScore;
  $('lblStatCatches').textContent = LORE_CONFIG.hudLabels.statCatches;
  $('lblStatCombo').textContent = LORE_CONFIG.hudLabels.statCombo;
  $('lblStatBest').textContent = LORE_CONFIG.hudLabels.statBest;
  $('lblEraBoxTitle').textContent = LORE_CONFIG.hudLabels.eraBoxTitle;

  $('introBtn').textContent = LORE_CONFIG.hudLabels.replayIntroCta;
  $('introBtn').title = LORE_CONFIG.hudLabels.replayIntroTitle;
  $('keysHelp').textContent = LORE_CONFIG.hudLabels.keysHelp;

  $('pauseBadge').textContent = LORE_CONFIG.pauseModal.badge;
  $('pauseTitle').innerHTML = `${LORE_CONFIG.pauseModal.titleMain} <span>${LORE_CONFIG.pauseModal.titleAccent}</span>`;
  $('pauseSub').innerHTML = `${LORE_CONFIG.pauseModal.subBefore} <kbd>${LORE_CONFIG.pauseModal.keyEsc}</kbd> ${LORE_CONFIG.pauseModal.subMiddle} <kbd>${LORE_CONFIG.pauseModal.keyP}</kbd> ${LORE_CONFIG.pauseModal.subAfter}`;
  $('resumeBtn').textContent = LORE_CONFIG.pauseModal.resumeCta;
  $('restartBtn').textContent = LORE_CONFIG.pauseModal.restartCta;
  $('pauseIntroBtn').textContent = LORE_CONFIG.pauseModal.introCta;

  $('bootLogo').innerHTML = `${LORE_CONFIG.heroTitleMain} <span>${LORE_CONFIG.heroTitleAccent}</span>`;
  $('bootMsg').textContent = LORE_CONFIG.bootScreen.loadingMsg;
  $('bootBtn').textContent = LORE_CONFIG.bootScreen.startBtn;

  const arcBtn = document.getElementById('arcadeBtn');
  if (arcBtn) {
    arcBtn.textContent = LORE_CONFIG.cafeArcade.menuBtnLabel;
    arcBtn.title = LORE_CONFIG.cafeArcade.menuBtnTitle;
  }
  const voyBtn = document.getElementById('voyageBtn');
  if (voyBtn) {
    voyBtn.textContent = LORE_CONFIG.voyage.menuBtnLabel;
    voyBtn.title = LORE_CONFIG.voyage.menuBtnTitle;
  }
  const setOptional = (id: string, val: string): void => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  setOptional('arcadeBadge', LORE_CONFIG.cafeArcade.hudBadge);
  setOptional('lblArcScore', LORE_CONFIG.cafeArcade.lblScore);
  setOptional('lblArcBest', LORE_CONFIG.cafeArcade.lblBest);
  setOptional('lblArcRound', LORE_CONFIG.cafeArcade.lblRound);
  setOptional('lblArcLives', LORE_CONFIG.cafeArcade.lblLives);
  setOptional('arcadeStepBackBtn', LORE_CONFIG.cafeArcade.stepBackBtn);
  setOptional('arcadeRestartBtn', LORE_CONFIG.cafeArcade.restartBtn);
  setOptional('arcadeExitBtn', LORE_CONFIG.cafeArcade.exitBtn);
  setOptional('voyageBadge', LORE_CONFIG.voyage.hudBadge);
  setOptional('lblVoyMode', LORE_CONFIG.voyage.lblMode);
  setOptional('lblVoySpeed', LORE_CONFIG.voyage.lblSpeed);
  setOptional('lblVoyAlt', LORE_CONFIG.voyage.lblAlt);
  setOptional('lblVoyHeading', LORE_CONFIG.voyage.lblHeading);
  setOptional('lblVoyFusion', LORE_CONFIG.voyage.lblFusion);
  setOptional('voyageToggleBtn', LORE_CONFIG.voyage.toggleFlightBtn);
  setOptional('voyTakeoffBtn', 'FUSIÓN 0%');
  setOptional('voyageRestartBtn', LORE_CONFIG.voyage.restartBtn);
  setOptional('voyageExitBtn', LORE_CONFIG.voyage.exitBtn);
  setOptional('voyageHint', G.inputMode === 'touch' ? LORE_CONFIG.voyage.hintTouch : LORE_CONFIG.voyage.hint);

  const hub = LORE_CONFIG.onlineHub;
  setOptional('googleSignInBtn', hub.googleSignInCta);
  setOptional('quickPilotBtn', hub.quickPilotCta);
  setOptional('editProfileBtn', hub.editProfileCta);
  setOptional('hubTabPlay', hub.hubTabPlay);
  setOptional('hubTabRank', hub.hubTabRanking);
  setOptional('hubTabGuide', hub.hubTabGuide);
  setOptional('lblPrimaryModeTag', hub.primaryModeTag);
  setOptional('lblVoyageTag', hub.secondaryVoyageTag);
  setOptional('voyageSub', hub.secondaryVoyageSub);
  setOptional('lblArcadeTag', hub.secondaryArcadeTag);
  setOptional('arcadeBestSub', hub.secondaryArcadeSub);
  setOptional('lblLeaderboardTitle', hub.leaderboardTitle);
  setOptional('lbTabFlux', hub.lbTabFlux);
  setOptional('lbTabArcade', hub.lbTabArcade);
  setOptional('lbLocalNotice', hub.lbLocalNotice);
  setOptional('claimScoreGoogleBtn', hub.syncBanner.guestClaimCta);
  const lbRef = document.getElementById('lbRefreshBtn');
  if (lbRef) lbRef.title = hub.leaderboardRefreshTitle;

  const pm = hub.profileModal;
  setOptional('profileBadge', pm.badge);
  const pTitle = document.getElementById('profileTitle');
  if (pTitle) pTitle.innerHTML = `${pm.titleMain} <span>${pm.titleAccent}</span>`;
  setOptional('profileSub', pm.sub);
  setOptional('lblUsername', pm.usernameLabel);
  setOptional('usernameHelp', pm.usernameHelp);
  setOptional('lblAvatarGrid', pm.avatarLabel);
  setOptional('saveProfileBtn', pm.saveCta);
  setOptional('closeProfileBtn', pm.cancelCta);
  setOptional('signOutBtn', hub.signOutCta);
  const uInput = document.getElementById('usernameInput') as HTMLInputElement | null;
  if (uInput) uInput.placeholder = pm.usernamePlaceholder;
}
