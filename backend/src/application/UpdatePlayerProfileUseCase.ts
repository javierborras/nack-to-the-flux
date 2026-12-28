import {
  isAvatarPresetId,
  validateUsernameFormat,
  type PlayerProfileDto,
  type UpdateProfileRequestDto,
} from '../../../shared/src/index.ts';
import { DomainError, isUniqueConstraintError } from '../domain/errors.ts';
import type { IPlayerRepository } from '../domain/ports.ts';

export class UpdatePlayerProfileUseCase {
  private readonly players: IPlayerRepository;

  constructor(players: IPlayerRepository) {
    this.players = players;
  }

  async execute(playerId: string, input: UpdateProfileRequestDto): Promise<PlayerProfileDto> {
    const current = await this.players.findById(playerId);
    if (!current) {
      throw new DomainError('PLAYER_NOT_FOUND', 404, 'Player profile not found.');
    }

    let username: string | undefined;
    let usernameNorm: string | undefined;
    if (input.username !== undefined) {
      const check = validateUsernameFormat(input.username);
      if (!check.valid) {
        const message =
          check.reason === 'RESERVED'
            ? 'That username is reserved.'
            : 'Username must be 3-20 characters using letters, numbers, or underscore.';
        throw new DomainError(`USERNAME_${check.reason}`, 400, message);
      }
      const taken = await this.players.isUsernameTaken(check.normalized, playerId);
      if (taken) {
        throw new DomainError('USERNAME_TAKEN', 409, 'That username is already in use.');
      }
      username = check.trimmed;
      usernameNorm = check.normalized;
    }

    let avatarPresetId = input.avatarPresetId;
    if (avatarPresetId !== undefined && !isAvatarPresetId(avatarPresetId)) {
      throw new DomainError('INVALID_AVATAR_PRESET', 400, 'Unknown avatar preset ID.');
    }

    let avatarKind = input.avatarKind;
    if (avatarKind !== undefined) {
      if (avatarKind !== 'preset' && avatarKind !== 'oauth') {
        throw new DomainError('INVALID_AVATAR_KIND', 400, 'Invalid avatar kind.');
      }
      if (avatarKind === 'oauth' && !current.avatarUrl) {
        throw new DomainError(
          'OAUTH_AVATAR_UNAVAILABLE',
          400,
          'No verified OAuth profile picture is available for this account.'
        );
      }
    }

    try {
      return await this.players.updateProfile({
        playerId,
        username,
        usernameNorm,
        avatarKind,
        avatarPresetId,
        needsProfileSetup: false,
        nowIso: new Date().toISOString(),
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        throw new DomainError('USERNAME_TAKEN', 409, 'That username is already in use.');
      }
      throw err;
    }
  }
}
