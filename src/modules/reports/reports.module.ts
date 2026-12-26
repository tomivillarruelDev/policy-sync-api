import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';
import { DeskReportService } from './desk-report.service';
import { DeskOperationsQuery } from './desk-operations.query';
import { DeskBusinessQuery } from './desk-business.query';
import { Policy } from '../policy/entities/policy.entity';
import { PolicyInstallment } from '../policy/entities/policy-installment.entity';
import { Claim } from '../claims/entities/claim.entity';
import { Commission } from '../commissions/entities/commission.entity';
import { CashFlow } from '../cash-flow/entities/cash-flow.entity';
import { Agent } from '../agent/entities/agent.entity';
import { Insurer } from '../insurer/entities/insurer.entity';
import { Sale } from '../sales/entities/sale.entity';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            Policy,
            PolicyInstallment,
            Claim,
            Commission,
            CashFlow,
            Agent,
            Insurer,
            Sale,
        ]),
    ],
    controllers: [ReportsController],
    providers: [
        ReportsService,
        DeskReportService,
        DeskOperationsQuery,
        DeskBusinessQuery,
    ],
    exports: [ReportsService, DeskReportService],
})
export class ReportsModule {}
