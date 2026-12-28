import { AVATAR_PRESET_META, type AvatarPresetId } from '@shared/avatars';
import type { AvatarKind } from '@shared/contracts';

function avatarGlyph(id: AvatarPresetId, accent: string): string {
  switch (id) {
    case 'flux_capacitor':
      return `<rect x="14" y="10" width="36" height="44" rx="7" fill="none" stroke="${accent}" stroke-width="2.5"/><path d="M22 20 L32 32 L42 20 M32 32 L32 46" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/><circle cx="32" cy="32" r="4.5" fill="${accent}"/>`;
    case 'interceptor_88':
      return `<path d="M9 40 L26 24 L49 26 L56 35 L46 42 L14 43 Z" fill="${accent}" opacity="0.9"/><path d="M27 27 L44 28 L49 34 L25 34 Z" fill="#06121e"/><path d="M6 42 L16 39 M6 46 L15 44" stroke="#ffb547" stroke-width="2.6" stroke-linecap="round"/>`;
    case 'chrono_loco':
      return `<rect x="14" y="24" width="32" height="18" rx="4" fill="${accent}"/><rect x="36" y="14" width="12" height="12" rx="2" fill="#ffd08a"/><rect x="18" y="16" width="6" height="8" rx="1" fill="#fff"/><circle cx="20" cy="44" r="5" fill="#1a120a" stroke="#fff" stroke-width="2"/><circle cx="32" cy="44" r="5" fill="#1a120a" stroke="#fff" stroke-width="2"/><circle cx="44" cy="44" r="5" fill="#1a120a" stroke="#fff" stroke-width="2"/>`;
    case 'neon_hoverboard':
      return `<path d="M10 38 Q32 28 54 32 L50 40 Q30 37 12 44 Z" fill="${accent}"/><path d="M16 45 L46 42" stroke="#5fd4ff" stroke-width="2.5" stroke-linecap="round"/><circle cx="20" cy="37" r="3" fill="#fde047"/><circle cx="43" cy="35" r="3" fill="#fde047"/>`;
    case 'clocktower_bolt':
      return `<circle cx="32" cy="32" r="20" fill="none" stroke="${accent}" stroke-width="2.5"/><path d="M32 16 L32 32 L41 37" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M36 6 L26 24 L34 24 L27 42" fill="none" stroke="#5fd4ff" stroke-width="2.5" stroke-linejoin="round"/>`;
    case 'isotope_cell':
      return `<rect x="22" y="12" width="20" height="40" rx="5" fill="#0d2a1c" stroke="${accent}" stroke-width="2.5"/><rect x="26" y="20" width="12" height="24" rx="3" fill="${accent}"/><rect x="19" y="12" width="26" height="5" rx="2" fill="#cbd5e1"/><rect x="19" y="47" width="26" height="5" rx="2" fill="#cbd5e1"/>`;
    case 'outlaw_1885':
      return `<path d="M12 36 Q32 26 52 36 Q32 42 12 36 Z" fill="${accent}"/><path d="M21 31 L24 17 Q32 13 40 17 L43 31 Z" fill="#92400e" stroke="${accent}" stroke-width="2"/><polygon points="32,42 34,47 39,47 35,50 36,55 32,52 28,55 29,50 25,47 30,47" fill="#fde047"/>`;
    case 'holomax_shark':
      return `<path d="M14 44 L22 22 L42 16 L34 29 L52 34 L36 44 Z" fill="${accent}"/><path d="M22 36 L26 39 L30 36 L34 39 L38 36" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><circle cx="34" cy="24" r="2.2" fill="#041320"/>`;
    case 'fusion_core':
      return `<path d="M19 42 L23 18 L41 18 L45 42 Z" fill="#e2e8f0"/><rect x="21" y="41" width="22" height="9" rx="3" fill="#475569"/><rect x="25" y="12" width="14" height="6" rx="2" fill="#5fd4ff"/><circle cx="32" cy="30" r="6" fill="#0ea5e9"/>`;
    case 'arcade_zapper':
      return `<rect x="16" y="16" width="32" height="24" rx="5" fill="#1b1220" stroke="${accent}" stroke-width="2.5"/><path d="M24 28 L31 28 M27.5 24.5 L27.5 31.5" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><circle cx="39" cy="25" r="2.5" fill="${accent}"/><circle cx="39" cy="31" r="2.5" fill="#fde047"/><path d="M24 46 L40 46" stroke="${accent}" stroke-width="4" stroke-linecap="round"/>`;
    case 'cyber_visor':
      return `<path d="M12 28 Q32 16 52 28 L49 38 Q32 30 15 38 Z" fill="${accent}"/><path d="M18 30 L46 30" stroke="#fff" stroke-width="2" opacity="0.7"/><circle cx="24" cy="46" r="2.5" fill="#5fd4ff"/><circle cx="32" cy="46" r="2.5" fill="#ff5d9e"/><circle cx="40" cy="46" r="2.5" fill="#5fd4ff"/>`;
    case 'cosmic_portal':
      return `<circle cx="32" cy="32" r="20" fill="none" stroke="${accent}" stroke-width="2.5" stroke-dasharray="10 5"/><circle cx="32" cy="32" r="13" fill="none" stroke="#5fd4ff" stroke-width="2.2"/><circle cx="32" cy="32" r="6" fill="#fff"/>`;
  }
}

export function buildAvatarSvgMarkup(presetId: AvatarPresetId): string {
  const meta = AVATAR_PRESET_META[presetId];
  return `<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true"><rect width="64" height="64" rx="16" fill="${meta.bgHex}"/><rect x="1.5" y="1.5" width="61" height="61" rx="14.5" fill="none" stroke="${meta.accentHex}" stroke-opacity="0.38" stroke-width="2"/>${avatarGlyph(presetId, meta.accentHex)}</svg>`;
}

export function renderPlayerAvatar(
  container: HTMLElement,
  avatarKind: AvatarKind,
  avatarPresetId: AvatarPresetId,
  avatarUrl: string | null,
  altText = ''
): void {
  if (avatarKind === 'oauth' && avatarUrl) {
    container.innerHTML = '';
    const img = document.createElement('img');
    img.src = avatarUrl;
    img.alt = altText;
    img.referrerPolicy = 'no-referrer';
    img.decoding = 'async';
    img.addEventListener(
      'error',
      () => {
        container.innerHTML = buildAvatarSvgMarkup(avatarPresetId);
      },
      { once: true }
    );
    container.appendChild(img);
    return;
  }
  container.innerHTML = buildAvatarSvgMarkup(avatarPresetId);
}
