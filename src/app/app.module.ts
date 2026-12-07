import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { DatabaseModule } from '../database/database.module.js';
import { AuthModule } from '@modules/user/auth/auth.module.js';
import { RoomsModule } from '@modules/rooms/rooms.module.js';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { CONFIG } from '@common/config.js';
import {
  THROTTLE_LIMIT_DEFAULT,
  THROTTLE_TTL_MS_DEFAULT,
} from '@common/constants/throttle.constants.js';

const positiveInt = (value: unknown, fallback: number): number => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => [
        {
          name: 'default',
          ttl: positiveInt(configService.get(CONFIG.THROTTLE_TTL_MS), THROTTLE_TTL_MS_DEFAULT),
          limit: positiveInt(configService.get(CONFIG.THROTTLE_LIMIT), THROTTLE_LIMIT_DEFAULT),
        },
      ],
    }),
    DatabaseModule,
    AuthModule,
    RoomsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
