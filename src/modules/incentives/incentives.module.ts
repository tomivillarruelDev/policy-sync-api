import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IncentivesService } from './incentives.service';
import { IncentivesController } from './incentives.controller';
import { Incentive } from './entities/incentive.entity';

@Module({
    imports: [TypeOrmModule.forFeature([Incentive])],
    controllers: [IncentivesController],
    providers: [IncentivesService],
    exports: [IncentivesService],
})
export class IncentivesModule {}
