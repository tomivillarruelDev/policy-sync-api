import { Controller, Get } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ActivityLog } from './activity-log.entity';

const LIMIT = 2000;

/** Sólo administradores (ver auth/access.ts). */
@Controller('activity')
export class ActivityController {
  constructor(@InjectRepository(ActivityLog) private readonly logs: Repository<ActivityLog>) {}

  /** Lo más reciente primero. */
  @Get()
  findAll() {
    return this.logs.find({ order: { createdAt: 'DESC', id: 'ASC' }, take: LIMIT });
  }
}
