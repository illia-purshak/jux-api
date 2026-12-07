import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { RoomsService } from './rooms.service.js';
import { CreateRoomDto, QueryListRoomDto, QueryRoomDto, UpdateRoomDto } from './rooms.dto.js';
import { Room } from '@entities/room.entity.js';
import { ResponseListDto } from '@common/dto/meta.dto.js';
import { AccessTokenGuard, RegisteredOnlyGuard } from '@common/guards/jwt-auth.guard.js';
import { CurrentUserId } from '@common/decorators/index.js';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ApiPaginatedResponse } from '@common/decorators/api-paginated-response.decorator.js';

@ApiTags('rooms')
@Controller('rooms')
export class RoomsController {
  constructor(private readonly roomsService: RoomsService) {}

  @SkipThrottle()
  @ApiOperation({ summary: 'Get a room by id' })
  @ApiNotFoundResponse({ description: 'Room not found' })
  @ApiBadRequestResponse({ description: 'Invalid id or query params' })
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Query() query: QueryRoomDto,
  ): Promise<Room | null> {
    return this.roomsService.findOne(id, query);
  }

  @SkipThrottle()
  @ApiOperation({ summary: 'List rooms with search, filters, sorting and pagination' })
  @ApiPaginatedResponse(Room)
  @ApiBadRequestResponse({ description: 'Invalid query params' })
  @Get()
  async findAll(@Query() query: QueryListRoomDto): Promise<ResponseListDto<Room>> {
    return await this.roomsService.findAll(query);
  }

  @ApiOperation({
    summary: 'Create a room owned by the current user',
    description: 'Registered users only; generates a unique invitation code.',
  })
  @ApiBearerAuth()
  @ApiBadRequestResponse({ description: 'Validation failed' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @ApiForbiddenResponse({ description: 'Guests cannot create rooms' })
  @ApiNotFoundResponse({ description: 'User not found' })
  @ApiTooManyRequestsResponse({ description: 'Rate limit exceeded' })
  @ApiInternalServerErrorResponse({ description: 'Could not generate a unique invitation code' })
  @UseGuards(RegisteredOnlyGuard)
  @Post()
  async create(@Body() dto: CreateRoomDto, @CurrentUserId() userId: number): Promise<Room> {
    return await this.roomsService.create(dto, userId);
  }

  @ApiOperation({ summary: 'Update a room owned by the current user' })
  @ApiBearerAuth()
  @ApiBadRequestResponse({ description: 'Invalid roomId or body' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @ApiNotFoundResponse({ description: 'Room not found or not owned by the user' })
  @ApiTooManyRequestsResponse({ description: 'Rate limit exceeded' })
  @UseGuards(AccessTokenGuard)
  @Patch('/:roomId')
  async update(
    @Body() dto: UpdateRoomDto,
    @Param('roomId', ParseIntPipe) roomId: number,
    @CurrentUserId() userId: number,
  ): Promise<Room> {
    return await this.roomsService.update(dto, userId, roomId);
  }

  @ApiOperation({ summary: 'Delete a room owned by the current user' })
  @ApiBearerAuth()
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @ApiNotFoundResponse({ description: 'Room not found or not owned by the user' })
  @ApiTooManyRequestsResponse({ description: 'Rate limit exceeded' })
  @ApiBadRequestResponse({ description: 'Invalid roomId' })
  @UseGuards(AccessTokenGuard)
  @Delete('/:roomId')
  async delete(
    @Param('roomId', ParseIntPipe) roomId: number,
    @CurrentUserId() userId: number,
  ): Promise<Room> {
    return await this.roomsService.delete(userId, roomId);
  }

  @UseGuards(AccessTokenGuard)
  @Patch('/:code/join')
  async joinByCode(
    @Param('code', ParseIntPipe) code: string,
    @CurrentUserId() userId: number,
  ): Promise<Room> {
    return await this.roomsService.join(userId, code);
  }

  // TODO: Myabe add regenerate invitation code path
}
