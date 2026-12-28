import {
  validateUsernameFormat,
  type UsernameCheckResponseDto,
} from '../../../shared/src/index.ts';
import type { IPlayerRepository } from '../domain/ports.ts';

export class CheckUsernameUseCase {
  private readonly players: IPlayerRepository;

  constructor(players: IPlayerRepository) {
    this.players = players;
  }

  async execute(
    rawUsername: string,
    excludePlayerId?: string
  ): Promise<UsernameCheckResponseDto> {
    const trimmed = rawUsername.trim();
    const check = validateUsernameFormat(trimmed);
    if (!check.valid) {
      return {
        username: trimmed,
        normalized: trimmed.toLowerCase(),
        available: false,
        reason: check.reason,
      };
    }

    const taken = await this.players.isUsernameTaken(check.normalized, excludePlayerId);
    return {
      username: check.trimmed,
      normalized: check.normalized,
      available: !taken,
      reason: taken ? 'TAKEN' : 'OK',
    };
  }
}
