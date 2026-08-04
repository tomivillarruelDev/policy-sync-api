import { Controller, Get } from '@nestjs/common';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
    constructor(private readonly reportsService: ReportsService) {}

    @Get()
    getSummary() {
        return this.reportsService.getDashboardStats();
    }

    @Get('dashboard')
    getDashboard() {
        return this.reportsService.getDashboardStats();
    }

    @Get('financial')
    getFinancial() {
        return this.reportsService.getFinancial();
    }

    @Get('claims-summary')
    getClaimsSummary() {
        return this.reportsService.getClaimsSummary();
    }

    @Get('sales-performance')
    getSalesPerformance() {
        return this.reportsService.getSalesPerformance();
    }
}
