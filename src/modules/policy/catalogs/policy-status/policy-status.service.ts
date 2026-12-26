import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BaseService } from 'src/common/base/base.service';
import { POLICY_STATUSES } from './policy-status.constants';
import { PolicyStatus } from './policy-status.entity';

@Injectable()
export class PolicyStatusService extends BaseService<PolicyStatus> implements OnModuleInit {
    constructor(
        @InjectRepository(PolicyStatus)
        private readonly policyStatusRepo: Repository<PolicyStatus>,
    ) {
        super(policyStatusRepo);
    }

    /** Agrega los estados que falten: una base ya cargada recibe los nuevos sin resembrar. */
    async onModuleInit(): Promise<void> {
        await this.policyStatusRepo
            .createQueryBuilder()
            .insert()
            .values(POLICY_STATUSES)
            .orIgnore()
            .execute();
    }

    findAll(): Promise<PolicyStatus[]> {
        return this.policyStatusRepo.find();
    }
}
