import { Controller, Get } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { DeskReportService } from './desk-report.service';

@Controller('reports')
export class ReportsController {
    constructor(
        private readonly reportsService: ReportsService,
        private readonly deskReportService: DeskReportService,
    ) {}

    @Get()
    getSummary() {
        return this.reportsService.getDashboardStats();
    }

    @Get('dashboard')
    getDashboard() {
        return this.reportsService.getDashboardStats();
    }

    /** Escritorio: qué hay que hacer hoy. Distinto de `dashboard`, que resume el negocio. */
    @Get('desk')
    getDesk() {
        return this.deskReportService.getDeskReport();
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
