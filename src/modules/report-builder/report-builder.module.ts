import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReportBuilderController } from './report-builder.controller';
import { SavedReport } from './saved-report.entity';

@Module({
  imports: [TypeOrmModule.forFeature([SavedReport])],
  controllers: [ReportBuilderController],
})
export class ReportBuilderModule {}
