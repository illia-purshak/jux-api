import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ForbiddenException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { QueryFailedError, type Repository } from 'typeorm';
import { RoomAccessByEnum, type Room } from '@entities/room.entity.js';
import type { User } from '@entities/users.entity.js';
import type { RoomMembers } from '@entities/roomMembers.entity.js';
import { RoomsService } from '@modules/rooms/rooms.service.js';

describe('RoomsService', () => {
  const userRepository = { findOne: vi.fn() };
  const roomMembersRepository = {};
  const queryBuilder = {
    andWhere: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    getOne: vi.fn(),
  };
  const roomRepository = {
    createQueryBuilder: vi.fn(() => queryBuilder),
    create: vi.fn((data: Partial<Room>) => data),
    save: vi.fn(async (data: Partial<Room>) => ({ id: 1, ...data })),
  };

  let service: RoomsService;

  beforeEach(() => {
    vi.clearAllMocks();

    service = new RoomsService(
      roomRepository as unknown as Repository<Room>,
      roomMembersRepository as unknown as Repository<RoomMembers>,
      userRepository as unknown as Repository<User>,
    );
  });

  describe('findOne', () => {
    const id = 1;
    const room = { id: 1, name: 'room', accessBy: 'public' };

    it('returns the room by its id with all fields when fields are not passed', async () => {
      queryBuilder.getOne.mockResolvedValue(room);

      const result = await service.findOne(id, {});

      expect(result).toBe(room);
      expect(roomRepository.createQueryBuilder).toHaveBeenCalledWith('rm');
      expect(queryBuilder.andWhere).toHaveBeenCalledWith({ id });
      expect(queryBuilder.select).not.toHaveBeenCalled();
    });

    it('selects only requested fields', async () => {
      queryBuilder.getOne.mockResolvedValue(room);

      await service.findOne(id, { fields: ['id', 'name'] });

      expect(queryBuilder.select).toHaveBeenCalledWith(['rm.id', 'rm.name']);
    });

    it('ignores fields that are not allowed in response', async () => {
      queryBuilder.getOne.mockResolvedValue(room);

      await service.findOne(id, { fields: ['name', 'user', 'passwordHash'] });

      expect(queryBuilder.select).toHaveBeenCalledWith(['rm.name']);
    });

    it('selects all fields when none of the passed fields are allowed', async () => {
      queryBuilder.getOne.mockResolvedValue(room);

      await service.findOne(id, { fields: ['user'] });

      expect(queryBuilder.select).not.toHaveBeenCalled();
    });

    it('throws NotFoundException when the room does not exist', async () => {
      queryBuilder.getOne.mockResolvedValue(null);

      await expect(service.findOne(id, {})).rejects.toThrow(NotFoundException);
    });
  });

  describe('create', () => {
    const userId = 7;
    const dto = { name: 'room', accessBy: RoomAccessByEnum.public };
    const uniqueViolation = () =>
      new QueryFailedError(
        'INSERT',
        [],
        Object.assign(new Error('duplicate key'), { code: '23505' }),
      );

    it('creates the room owned by the user', async () => {
      const user = { id: userId, isGuest: false };
      const invitationCode = 'FREE01';

      userRepository.findOne.mockResolvedValue(user);
      vi.spyOn(service, 'createInvitationCode').mockReturnValueOnce(invitationCode);

      const result = await service.create(dto, userId);

      expect(userRepository.findOne).toHaveBeenCalledWith({ where: { id: userId } });
      expect(roomRepository.create).toHaveBeenCalledWith({ ...dto, invitationCode, owner: user });
      expect(roomRepository.save).toHaveBeenCalledWith({ ...dto, invitationCode, owner: user });
      expect(result).toEqual({ id: 1, ...dto, invitationCode, owner: user });
    });

    it('retries with a new invitation code when the code is already taken', async () => {
      userRepository.findOne.mockResolvedValue({ id: userId, isGuest: false });
      vi.spyOn(service, 'createInvitationCode')
        .mockReturnValueOnce('TAKEN1')
        .mockReturnValueOnce('FREE01');
      roomRepository.save.mockRejectedValueOnce(uniqueViolation());

      const result = await service.create(dto, userId);

      expect(roomRepository.save).toHaveBeenCalledTimes(2);
      expect(roomRepository.save.mock.calls[0][0]).toMatchObject({ invitationCode: 'TAKEN1' });
      expect(roomRepository.save.mock.calls[1][0]).toMatchObject({ invitationCode: 'FREE01' });
      expect(result).toMatchObject({ id: 1, invitationCode: 'FREE01' });
    });

    it('throws InternalServerErrorException after 5 collisions in a row', async () => {
      userRepository.findOne.mockResolvedValue({ id: userId, isGuest: false });
      for (let i = 0; i < 5; i++) roomRepository.save.mockRejectedValueOnce(uniqueViolation());

      await expect(service.create(dto, userId)).rejects.toThrow(InternalServerErrorException);
      expect(roomRepository.save).toHaveBeenCalledTimes(5);
    });

    it('rethrows a non-unique-violation error without retry', async () => {
      userRepository.findOne.mockResolvedValue({ id: userId, isGuest: false });
      const error = new Error('connection lost');
      roomRepository.save.mockRejectedValueOnce(error);

      await expect(service.create(dto, userId)).rejects.toBe(error);
      expect(roomRepository.save).toHaveBeenCalledTimes(1);
    });

    it('throws NotFoundException when the user does not exist', async () => {
      userRepository.findOne.mockResolvedValue(null);

      await expect(service.create(dto, userId)).rejects.toThrow(NotFoundException);
      expect(roomRepository.save).not.toHaveBeenCalled();
    });

    it('throws ForbiddenException for a guest', async () => {
      userRepository.findOne.mockResolvedValue({ id: userId, isGuest: true });

      await expect(service.create(dto, userId)).rejects.toThrow(ForbiddenException);
      expect(roomRepository.save).not.toHaveBeenCalled();
    });
  });
});
