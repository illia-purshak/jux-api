import { Body, Controller, Cookies, Get, Post, Res, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { AccessTokenDto, LoginDto, RegisterDto } from './dto/index.js';
import {
  REFRESH_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE_OPTIONS,
  REFRESH_TOKEN_TTL_MS,
} from './auth.constants.js';
import type { Response } from 'express';
import { CurrentUserId } from '@common/decorators/current-user.decorator.js';
import { SkipThrottle } from '@nestjs/throttler';
import { AccessTokenGuard, OptionalJwtAuthGuard } from '@common/guards/jwt-auth.guard.js';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiInternalServerErrorResponse,
  ApiOkResponse,
  ApiOperation,
  ApiSecurity,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @ApiOperation({
    summary: 'Get a guest session',
    description:
      'Creates a guest user, or reuses the one from a valid access token. Sets the refresh token cookie.',
  })
  @ApiBearerAuth()
  // `{}` marks the bearer token as optional
  @ApiSecurity({})
  @ApiTooManyRequestsResponse({ description: 'Rate limit exceeded' })
  @UseGuards(OptionalJwtAuthGuard)
  @Post('guest')
  async guest(
    @Res({ passthrough: true }) resp: Response,
    @CurrentUserId({ allowUndefined: true }) id?: number,
  ): Promise<AccessTokenDto> {
    const { refreshToken: newRefresh, accessToken } = await this.authService.guest(id);

    this.setCookie(resp, newRefresh);

    return { accessToken };
  }

  @ApiOperation({
    summary: 'Upgrade the current guest to a registered user',
    description: 'Sets the refresh token cookie.',
  })
  @ApiBearerAuth()
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @ApiConflictResponse({ description: 'User is already registered or name/email is taken' })
  @ApiTooManyRequestsResponse({ description: 'Rate limit exceeded' })
  @ApiInternalServerErrorResponse({ description: 'Registered, but login failed' })
  @UseGuards(AccessTokenGuard)
  @Post('upgrade')
  async upgrade(
    @Body() dto: RegisterDto,
    @CurrentUserId() id: number,
    @Res({ passthrough: true }) resp: Response,
  ): Promise<AccessTokenDto> {
    const { refreshToken: newRefresh, accessToken } = await this.authService.upgrade(id, dto);

    this.setCookie(resp, newRefresh);

    return { accessToken };
  }

  @ApiOperation({
    summary: 'Log in by name or email',
    description: 'Sets the refresh token cookie.',
  })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiUnauthorizedResponse({ description: 'Invalid credentials' })
  @ApiTooManyRequestsResponse({ description: 'Rate limit exceeded' })
  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) resp: Response,
  ): Promise<AccessTokenDto> {
    const { refreshToken: newRefresh, accessToken } = await this.authService.login(dto);

    this.setCookie(resp, newRefresh);
    return { accessToken };
  }

  @SkipThrottle()
  @ApiOperation({ summary: 'Register a new user', description: 'Sets the refresh token cookie.' })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiConflictResponse({ description: 'Name or email is taken' })
  @ApiInternalServerErrorResponse({ description: 'Registered, but login failed' })
  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) resp: Response,
  ): Promise<AccessTokenDto> {
    const { refreshToken: newRefresh, accessToken } = await this.authService.register(dto);

    this.setCookie(resp, newRefresh);
    return { accessToken };
  }

  @ApiOperation({ summary: 'Rotate tokens using the refresh token cookie' })
  @ApiCookieAuth(REFRESH_TOKEN_COOKIE)
  @ApiUnauthorizedResponse({ description: 'Missing or invalid refresh token' })
  @ApiTooManyRequestsResponse({ description: 'Rate limit exceeded' })
  @Get('refresh')
  async refresh(
    @Cookies(REFRESH_TOKEN_COOKIE) refreshToken: string,
    @Res({ passthrough: true }) resp: Response,
  ): Promise<AccessTokenDto> {
    const { refreshToken: newRefresh, accessToken } = await this.authService.refresh({
      refreshToken,
    });

    this.setCookie(resp, newRefresh);
    return { accessToken };
  }

  @SkipThrottle()
  @ApiOperation({ summary: 'Log out: revoke the refresh token and clear its cookie' })
  @ApiCookieAuth(REFRESH_TOKEN_COOKIE)
  @ApiOkResponse({ schema: { example: { message: 'Logout successful' } } })
  @Get('logout')
  async logout(
    @Res({ passthrough: true }) resp: Response,
    @Cookies(REFRESH_TOKEN_COOKIE) refreshToken: string,
  ) {
    resp.clearCookie(REFRESH_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE_OPTIONS);

    await this.authService.logout(refreshToken);

    return { message: 'Logout successful' };
  }

  private setCookie(resp: Response, newRefresh: string) {
    resp.cookie(REFRESH_TOKEN_COOKIE, newRefresh, {
      ...REFRESH_TOKEN_COOKIE_OPTIONS,
      maxAge: REFRESH_TOKEN_TTL_MS,
    });
  }
}
