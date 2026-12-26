import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PolicyStatus } from '../modules/policy/catalogs/policy-status/policy-status.entity';
import { POLICY_STATUSES } from '../modules/policy/catalogs/policy-status/policy-status.constants';

@Injectable()
export class PolicyStatusSeeder {
    private readonly logger = new Logger(PolicyStatusSeeder.name);

    constructor(
        @InjectRepository(PolicyStatus)
        private readonly policyStatusRepo: Repository<PolicyStatus>,
    ) { }

    async seed() {
        this.logger.log('--- Iniciando carga de estados de pólizas ---');
        for (const statusData of POLICY_STATUSES) {
            const existing = await this.policyStatusRepo.findOne({
                where: { slug: statusData.slug },
            });
            if (!existing) {
                await this.policyStatusRepo.save(statusData);
                this.logger.log(`Estado de póliza creado: ${statusData.name}`);
            }
        }
        this.logger.log('--- Finalizó la carga de estados de pólizas ---');
    }
}
