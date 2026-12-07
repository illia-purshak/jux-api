import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { RoomsService } from './rooms.service.js';
import { CreateRoomDto, QueryListRoomDto, QueryRoomDto, UpdateRoomDto } from './rooms.dto.js';
import { Room } from '@entities/room.entity.js';
import { ResponseListDto } from '@common/dto/meta.dto.js';
import { AccessTokenGuard, RegisteredOnlyGuard } from '@common/guards/jwt-auth.guard.js';
import { CurrentUserId } from '@common/decorators/index.js';
import { SkipThrottle } from '@nestjs/throttler';

@Controller('rooms')
export class RoomsController {
  constructor(private readonly roomsService: RoomsService) {}

  @SkipThrottle()
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: QueryRoomDto,
  ): Promise<Room | null> {
    return this.roomsService.findOne(id, query);
  }

  @SkipThrottle()
  @Get()
  async findAll(@Query() query: QueryListRoomDto): Promise<ResponseListDto<Room>> {
    return await this.roomsService.findAll(query);
  }

  @UseGuards(RegisteredOnlyGuard)
  @Post()
  async create(
    @Body() dto: CreateRoomDto,
    @CurrentUserId() userId: number,
  ): Promise<Room> {
    return await this.roomsService.create(dto, userId);
  }

  @UseGuards(AccessTokenGuard)
  @Patch('/:roomId')
  async update(
    @Body() dto: UpdateRoomDto,
    @Param('roomId', ParseIntPipe) roomId: number,
    @CurrentUserId() userId: number,
  ): Promise<Room> {
    return await this.roomsService.update(dto, userId, roomId);
  }

  @UseGuards(AccessTokenGuard)
  @Delete('/:roomId')
  async delete(
    @Param('roomId', ParseIntPipe) roomId: number,
    @CurrentUserId() userId: number,
  ): Promise<Room> {
    return await this.roomsService.delete(userId, roomId);
  }

  // TODO: Myabe add regenerate invitation code path
}
