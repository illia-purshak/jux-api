import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';
import { QueryFailedError, type DataSource, type EntityManager, type Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from '@entities/users.entity.js';
import type { UserCredentails } from '@entities/userCredentials.entity.js';
import { sha256 } from '@utils/hash.helper.js';
import { AuthService } from '@modules/user/auth/auth.service.js';
import { AUTH_ERRORS, BCRYPT_SALT_ROUNDS } from '@modules/user/auth/auth.constants.js';

vi.mock('bcrypt', () => ({
  compare: vi.fn(),
  hash: vi.fn(),
}));

describe('AuthService', () => {
  const jwtService = { sign: vi.fn() };
  const userRepository = { findOne: vi.fn() };
  const queryBuilder = {
    update: vi.fn().mockReturnThis(),
    set: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    andWhere: vi.fn().mockReturnThis(),
    execute: vi.fn(),
  };
  const userCredRepository = {
    findOne: vi.fn(),
    update: vi.fn(),
  };

  const mockManager = {
    findOne: vi.fn(),
    create: vi.fn(),
    merge: vi.fn(),
    save: vi.fn(),
    createQueryBuilder: vi.fn(() => queryBuilder),
  };
  const dataSource = {
    manager: mockManager,
    transaction: vi.fn(async <T>(callback: (manager: EntityManager) => Promise<T>): Promise<T> => {
      return callback(mockManager as unknown as EntityManager);
    }),
  };

  let service: AuthService;

  beforeEach(() => {
    vi.clearAllMocks();
    queryBuilder.execute.mockResolvedValue({ affected: 1 });

    service = new AuthService(
      jwtService as unknown as JwtService,
      userRepository as unknown as Repository<User>,
      userCredRepository as unknown as Repository<UserCredentails>,
      dataSource as unknown as DataSource,
    );
  });

  describe('guest', () => {
    const id = 1;
    const user = { id: 1, name: null, email: null };
    const newGuest = { credentials: {} };

    it('creates new guest and returns tokens when id is not passed', async () => {
      mockManager.create.mockReturnValue(newGuest);
      mockManager.save.mockResolvedValue(user);
      jwtService.sign.mockReturnValue('access-token');

      const result = await service.guest();

      expect(result).toEqual({
        accessToken: 'access-token',
        refreshToken: expect.any(String),
      });
      expect(mockManager.findOne).not.toHaveBeenCalled();
      expect(mockManager.create).toHaveBeenCalledWith(User, { credentials: {} });
      expect(mockManager.save).toHaveBeenCalledWith(newGuest);
      expect(jwtService.sign).toHaveBeenCalledWith({ sub: 1 });
      expect(queryBuilder.where).toHaveBeenCalledWith({ userId: 1 });
    });

    it('returns tokens to existing guest', async () => {
      mockManager.findOne.mockResolvedValue(user);
      jwtService.sign.mockReturnValue('access-token');

      const result = await service.guest(id);

      expect(result).toEqual({
        accessToken: 'access-token',
        refreshToken: expect.any(String),
      });
      expect(mockManager.findOne).toHaveBeenCalledWith(User, {
        where: { id, isGuest: true },
      });
      expect(mockManager.create).not.toHaveBeenCalled();
      expect(mockManager.save).not.toHaveBeenCalled();
      expect(jwtService.sign).toHaveBeenCalledWith({ sub: 1 });
    });

    it('creates new guest when guest with passed id is not found', async () => {
      mockManager.findOne.mockResolvedValue(null);
      mockManager.create.mockReturnValue(newGuest);
      mockManager.save.mockResolvedValue(user);
      jwtService.sign.mockReturnValue('access-token');

      const result = await service.guest(id);

      expect(result).toEqual({
        accessToken: 'access-token',
        refreshToken: expect.any(String),
      });
      expect(mockManager.findOne).toHaveBeenCalledWith(User, {
        where: { id, isGuest: true },
      });
      expect(mockManager.create).toHaveBeenCalledWith(User, { credentials: {} });
      expect(mockManager.save).toHaveBeenCalledWith(newGuest);
      expect(jwtService.sign).toHaveBeenCalledWith({ sub: 1 });
    });
  });

  describe('upgrade', () => {
    const id = 1;
    const dto = { name: 'john', email: 'example@mail.com', password: 'Sob132Ad' };
    const guest = { id: 1, credentials: {} };
    const merged = {
      id: 1,
      name: 'john',
      email: 'example@mail.com',
      credentials: { passwordHash: 'hashed' },
    };

    it('fills guest with name, email, password and returns tokens', async () => {
      mockManager.findOne.mockResolvedValue(guest);
      vi.mocked(bcrypt.hash).mockResolvedValue('hashed' as never);
      mockManager.merge.mockReturnValue(merged);
      mockManager.save.mockResolvedValue(merged);
      jwtService.sign.mockReturnValue('access-token');

      const result = await service.upgrade(id, dto);

      expect(result).toEqual({
        accessToken: 'access-token',
        refreshToken: expect.any(String),
      });
      expect(mockManager.findOne).toHaveBeenCalledWith(User, {
        where: { id, isGuest: true },
        relations: { credentials: true },
      });
      expect(bcrypt.hash).toHaveBeenCalledWith('Sob132Ad', BCRYPT_SALT_ROUNDS);
      expect(mockManager.merge).toHaveBeenCalledWith(User, guest, {
        name: 'john',
        email: 'example@mail.com',
        credentials: { passwordHash: 'hashed' },
      });
      expect(mockManager.save).toHaveBeenCalledWith(merged);
      expect(jwtService.sign).toHaveBeenCalledWith({ sub: 1 });
      expect(queryBuilder.where).toHaveBeenCalledWith({ userId: 1 });
    });

    it('throws ConflictException when user is not a guest', async () => {
      mockManager.findOne.mockResolvedValue(null);

      await expect(service.upgrade(id, dto)).rejects.toThrow(
        new ConflictException(AUTH_ERRORS.ALREADY_REGISTERED),
      );
      expect(bcrypt.hash).not.toHaveBeenCalled();
      expect(mockManager.save).not.toHaveBeenCalled();
      expect(jwtService.sign).not.toHaveBeenCalled();
    });

    it('throws ConflictException when name or email is taken (unique violation)', async () => {
      mockManager.findOne.mockResolvedValue(guest);
      vi.mocked(bcrypt.hash).mockResolvedValue('hashed' as never);
      mockManager.merge.mockReturnValue(merged);
      mockManager.save.mockRejectedValue(
        new QueryFailedError(
          'UPDATE ...',
          [],
          Object.assign(new Error('duplicate key'), { code: '23505' }),
        ),
      );

      await expect(service.upgrade(id, dto)).rejects.toThrow(
        new ConflictException(AUTH_ERRORS.USER_EXISTS),
      );
      expect(jwtService.sign).not.toHaveBeenCalled();
    });

    it('rethrows other DB errors unchanged', async () => {
      const otherDbError = new QueryFailedError(
        'UPDATE ...',
        [],
        Object.assign(new Error('any error'), { code: '11111' }),
      );
      mockManager.findOne.mockResolvedValue(guest);
      vi.mocked(bcrypt.hash).mockResolvedValue('hashed' as never);
      mockManager.merge.mockReturnValue(merged);
      mockManager.save.mockRejectedValue(otherDbError);

      await expect(service.upgrade(id, dto)).rejects.toBe(otherDbError);
    });

    it('throws InternalServerErrorException when upgraded but tokens are not saved', async () => {
      mockManager.findOne.mockResolvedValue(guest);
      vi.mocked(bcrypt.hash).mockResolvedValue('hashed' as never);
      mockManager.merge.mockReturnValue(merged);
      mockManager.save.mockResolvedValue(merged);
      queryBuilder.execute.mockRejectedValue(new Error('connection lost'));

      const error = await service.upgrade(id, dto).catch((err: unknown) => err);

      expect(error).toBeInstanceOf(InternalServerErrorException);
      expect((error as InternalServerErrorException).message).toBe(
        AUTH_ERRORS.REGISTERED_BUT_LOGIN_FAILED,
      );
    });
  });

  describe('login', () => {
    const dto = { identifier: 'john', password: 'secret' };
    const user = { id: 1, credentials: { passwordHash: 'hashed' } };

    it('returns tokens and saves refresh token hash when credentials are valid', async () => {
      mockManager.findOne.mockResolvedValue(user);
      vi.mocked(bcrypt.compare).mockResolvedValue(true as never);
      jwtService.sign.mockReturnValue('access-token');

      const result = await service.login(dto);

      expect(result).toEqual({
        accessToken: 'access-token',
        refreshToken: expect.any(String),
      });
      // passwordHash is `select: false`, so it must be requested explicitly.
      expect(mockManager.findOne).toHaveBeenCalledWith(
        User,
        expect.objectContaining({
          select: { id: true, credentials: { passwordHash: true } },
        }),
      );
      expect(bcrypt.compare).toHaveBeenCalledWith('secret', 'hashed');
      expect(jwtService.sign).toHaveBeenCalledWith({ sub: 1 });
      expect(mockManager.createQueryBuilder).toHaveBeenCalled();
      expect(queryBuilder.set).toHaveBeenCalledWith({
        refreshTokenHash: sha256(result.refreshToken),
        refreshExpiresAt: expect.any(Date),
      });
      expect(queryBuilder.where).toHaveBeenCalledWith({ userId: 1 });
      expect(queryBuilder.andWhere).not.toHaveBeenCalled();
    });

    it('throws UnauthorizedException when passwordHash is not loaded', async () => {
      mockManager.findOne.mockResolvedValue({ id: 1, credentials: {} });

      await expect(service.login(dto)).rejects.toThrow(
        new UnauthorizedException(AUTH_ERRORS.INVALID_CREDENTIALS),
      );
      expect(bcrypt.compare).not.toHaveBeenCalled();
    });

    it('throws UnauthorizedException when password is wrong', async () => {
      mockManager.findOne.mockResolvedValue(user);
      vi.mocked(bcrypt.compare).mockResolvedValue(false as never);

      await expect(service.login(dto)).rejects.toThrow(
        new UnauthorizedException(AUTH_ERRORS.INVALID_CREDENTIALS),
      );
      expect(jwtService.sign).not.toHaveBeenCalled();
      expect(queryBuilder.execute).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when user has no credentials row', async () => {
      mockManager.findOne.mockResolvedValue(user);
      vi.mocked(bcrypt.compare).mockResolvedValue(true as never);
      queryBuilder.execute.mockResolvedValue({ affected: 0 });

      await expect(service.login(dto)).rejects.toThrow(
        new NotFoundException(AUTH_ERRORS.CREDENTIALS_NOT_FOUND),
      );
    });
  });

  describe('register', () => {
    const dto = { name: 'john', email: 'example@mail.com', password: 'Sob132Ad' };
    const user = { id: 1 };
    const queryFailedErrorDuplicatedKey = new QueryFailedError(
      'INSERT ...',
      [],
      Object.assign(new Error('duplicate key'), { code: '23505' }),
    );
    const otherDbError = new QueryFailedError(
      'INSERT ...',
      [],
      Object.assign(new Error('any error'), { code: '11111' }),
    );

    it('returns tokens and saves refresh token hash after user registered', async () => {
      mockManager.findOne.mockResolvedValue(null);
      vi.mocked(bcrypt.hash).mockResolvedValue('hashed' as never);
      mockManager.create.mockReturnValue(user);
      mockManager.save.mockResolvedValue(user);
      jwtService.sign.mockReturnValue('access-token');

      const result = await service.register(dto);

      expect(result).toEqual({
        accessToken: 'access-token',
        refreshToken: expect.any(String),
      });
      expect(bcrypt.hash).toHaveBeenCalledWith('Sob132Ad', BCRYPT_SALT_ROUNDS);
      expect(mockManager.create).toHaveBeenCalledWith(User, {
        name: 'john',
        email: 'example@mail.com',
        credentials: { passwordHash: 'hashed' },
      });
      expect(mockManager.save).toHaveBeenCalledWith(User, user);
      expect(jwtService.sign).toHaveBeenCalledWith({ sub: 1 });
      expect(mockManager.createQueryBuilder).toHaveBeenCalled();
      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(queryBuilder.set).toHaveBeenCalledWith({
        refreshTokenHash: sha256(result.refreshToken),
        refreshExpiresAt: expect.any(Date),
      });
      expect(queryBuilder.where).toHaveBeenCalledWith({ userId: 1 });
    });

    it('throws InternalServerErrorException when user is created but tokens are not saved', async () => {
      mockManager.findOne.mockResolvedValue(null);
      vi.mocked(bcrypt.hash).mockResolvedValue('hashed' as never);
      mockManager.create.mockReturnValue(user);
      mockManager.save.mockResolvedValue(user);
      queryBuilder.execute.mockRejectedValue(new Error('connection lost'));

      const error = await service.register(dto).catch((err: unknown) => err);

      expect(error).toBeInstanceOf(InternalServerErrorException);
      expect((error as InternalServerErrorException).message).toBe(
        AUTH_ERRORS.REGISTERED_BUT_LOGIN_FAILED,
      );
      expect(mockManager.save).toHaveBeenCalledWith(User, user);
    });

    it('throws ConflictException when such email or name already taken', async () => {
      mockManager.findOne.mockResolvedValue(user);

      await expect(service.register(dto)).rejects.toThrow(
        new ConflictException(AUTH_ERRORS.USER_EXISTS),
      );
      expect(mockManager.create).not.toHaveBeenCalled();
      expect(mockManager.save).not.toHaveBeenCalled();
      expect(jwtService.sign).not.toHaveBeenCalled();
    });

    it('throws ConflictException when DB unique constraint is violated', async () => {
      mockManager.findOne.mockResolvedValue(null);
      vi.mocked(bcrypt.hash).mockResolvedValue('hashed' as never);
      mockManager.create.mockReturnValue(user);
      mockManager.save.mockRejectedValue(queryFailedErrorDuplicatedKey);

      await expect(service.register(dto)).rejects.toThrow(
        new ConflictException(AUTH_ERRORS.USER_EXISTS),
      );

      expect(bcrypt.hash).toHaveBeenCalledWith('Sob132Ad', BCRYPT_SALT_ROUNDS);
      expect(mockManager.create).toHaveBeenCalledWith(User, {
        name: 'john',
        email: 'example@mail.com',
        credentials: { passwordHash: 'hashed' },
      });

      expect(jwtService.sign).not.toHaveBeenCalled();
      expect(queryBuilder.execute).not.toHaveBeenCalled();
    });

    it('rethrows other DB errors unchanged', async () => {
      mockManager.findOne.mockResolvedValue(null);
      vi.mocked(bcrypt.hash).mockResolvedValue('hashed' as never);
      mockManager.create.mockReturnValue(user);
      mockManager.save.mockRejectedValue(otherDbError);

      await expect(service.register(dto)).rejects.toBe(otherDbError);

      expect(bcrypt.hash).toHaveBeenCalledWith('Sob132Ad', BCRYPT_SALT_ROUNDS);
      expect(mockManager.create).toHaveBeenCalledWith(User, {
        name: 'john',
        email: 'example@mail.com',
        credentials: { passwordHash: 'hashed' },
      });

      expect(jwtService.sign).not.toHaveBeenCalled();
      expect(queryBuilder.execute).not.toHaveBeenCalled();
    });
  });

  describe('refresh', () => {
    const dto = { refreshToken: 'old-refresh-token' };
    const user = { id: 'user-1' };

    it('returns new tokens and saves hash of the new refresh token', async () => {
      mockManager.findOne.mockResolvedValue(user);
      jwtService.sign.mockReturnValue('access-token');

      const result = await service.refresh(dto);

      expect(result).toEqual({
        accessToken: 'access-token',
        refreshToken: expect.any(String),
      });
      expect(result.refreshToken).not.toBe(dto.refreshToken);
      expect(mockManager.findOne).toHaveBeenCalledWith(User, {
        where: {
          credentials: {
            refreshTokenHash: sha256(dto.refreshToken),
            refreshExpiresAt: expect.anything(),
          },
        },
        relations: { credentials: true },
      });
      expect(jwtService.sign).toHaveBeenCalledWith({ sub: 'user-1' });
      expect(mockManager.createQueryBuilder).toHaveBeenCalled();
      expect(queryBuilder.set).toHaveBeenCalledWith({
        refreshTokenHash: sha256(result.refreshToken),
        refreshExpiresAt: expect.any(Date),
      });
      expect(queryBuilder.where).toHaveBeenCalledWith({ userId: 'user-1' });
      expect(queryBuilder.andWhere).toHaveBeenCalledWith('"refreshTokenHash" = :oldRefreshToken', {
        oldRefreshToken: sha256(dto.refreshToken),
      });
    });

    it('throws UnauthorizedException when the token was rotated concurrently', async () => {
      mockManager.findOne.mockResolvedValue(user);
      queryBuilder.execute.mockResolvedValue({ affected: 0 });

      await expect(service.refresh(dto)).rejects.toThrow(
        new UnauthorizedException(AUTH_ERRORS.INVALID_TOKEN),
      );
    });

    it('throws UnauthorizedException when refresh token is missing', async () => {
      await expect(service.refresh({ refreshToken: '' })).rejects.toThrow(
        new UnauthorizedException(AUTH_ERRORS.INVALID_TOKEN),
      );

      expect(dataSource.transaction).not.toHaveBeenCalled();
    });

    it('throws UnauthorizedException when token is not found or expired', async () => {
      mockManager.findOne.mockResolvedValue(null);

      await expect(service.refresh(dto)).rejects.toThrow(
        new UnauthorizedException(AUTH_ERRORS.INVALID_TOKEN),
      );

      expect(jwtService.sign).not.toHaveBeenCalled();
      expect(queryBuilder.execute).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    const refreshToken = 'refresh-token';
    const credentials = {
      userId: 'user-1',
      refreshTokenHash: sha256(refreshToken),
      refreshExpiresAt: new Date(),
    };

    it('clears refresh token of the user', async () => {
      userCredRepository.findOne.mockResolvedValue(credentials);

      await service.logout(refreshToken);

      expect(userCredRepository.findOne).toHaveBeenCalledWith({
        where: { refreshTokenHash: sha256(refreshToken) },
        select: { userId: true, refreshTokenHash: true, refreshExpiresAt: true },
      });
      expect(userCredRepository.update).toHaveBeenCalledWith(
        { userId: 'user-1' },
        { refreshTokenHash: null, refreshExpiresAt: null },
      );
    });

    it('does nothing when refresh token is missing', async () => {
      await service.logout(undefined);

      expect(userCredRepository.findOne).not.toHaveBeenCalled();
      expect(userCredRepository.update).not.toHaveBeenCalled();
    });

    it('does nothing when token is not found', async () => {
      userCredRepository.findOne.mockResolvedValue(null);

      await service.logout(refreshToken);

      expect(userCredRepository.update).not.toHaveBeenCalled();
    });

    it('does nothing when token has no expiration date', async () => {
      userCredRepository.findOne.mockResolvedValue({ ...credentials, refreshExpiresAt: null });

      await service.logout(refreshToken);

      expect(userCredRepository.update).not.toHaveBeenCalled();
    });
  });
});
