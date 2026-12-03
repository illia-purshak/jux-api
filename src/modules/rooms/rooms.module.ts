import { Module } from '@nestjs/common';
import { RoomsService } from './rooms.service.js';
import { RoomsController } from './rooms.controller.js';
import { User } from '@entities/users.entity.js';
import { Room } from '@entities/room.entity.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtSharedModule } from '../../jwt/jwt.module.js';
import { RoomMembers } from '@entities/roomMembers.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([User, Room, RoomMembers]), JwtSharedModule],
  controllers: [RoomsController],
  providers: [RoomsService],
})
export class RoomsModule {}
