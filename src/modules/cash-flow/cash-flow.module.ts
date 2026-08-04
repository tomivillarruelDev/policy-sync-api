import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CashFlowService } from './cash-flow.service';
import { CashFlowController } from './cash-flow.controller';
import { CashFlow } from './entities/cash-flow.entity';

@Module({
    imports: [TypeOrmModule.forFeature([CashFlow])],
    controllers: [CashFlowController],
    providers: [CashFlowService],
    exports: [CashFlowService],
})
export class CashFlowsModule {}
