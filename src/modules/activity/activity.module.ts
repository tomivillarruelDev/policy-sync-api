import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RecordsModule } from '../records/records.module';
import { ActivityLog } from './activity-log.entity';
import { ActivityController } from './activity.controller';
import { ActivityInterceptor } from './activity.interceptor';

@Module({
  imports: [TypeOrmModule.forFeature([ActivityLog]), RecordsModule],
  controllers: [ActivityController],
  providers: [{ provide: APP_INTERCEPTOR, useClass: ActivityInterceptor }],
})
export class ActivityModule {}
