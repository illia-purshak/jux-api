import { IntersectionType } from '@nestjs/swagger';

export class AccessTokenDto {
  /**
   * JWT to send as `Authorization: Bearer <token>`
   * @example "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
   */
  accessToken: string;
}

export class RefreshTokenDto {
  /** Refresh token, delivered as an httpOnly cookie */
  refreshToken: string;
}

export class TokenResponseDto extends IntersectionType(AccessTokenDto, RefreshTokenDto) {}
