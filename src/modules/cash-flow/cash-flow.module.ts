import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CashFlowsService } from './cash-flow.service';
import { CashFlowsController } from './cash-flow.controller';
import { CashFlow } from './entities/cash-flow.entity';

@Module({
    imports: [TypeOrmModule.forFeature([CashFlow])],
    controllers: [CashFlowsController],
    providers: [CashFlowsService],
    exports: [CashFlowsService],
})
export class CashFlowsModule {}
