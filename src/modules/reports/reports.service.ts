import { Injectable } from '@nestjs/common';

@Injectable()
export class ReportsService {
    getDashboardStats() { return { status: 'ok' }; }
    getFinancial() { return { status: 'ok' }; }
    getClaimsSummary() { return { status: 'ok' }; }
    getSalesPerformance() { return { status: 'ok' }; }
}
