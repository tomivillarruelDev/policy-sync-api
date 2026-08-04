import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContractService } from './contract.service';
import { ContractController } from './contract.controller';
import { Contract } from './entities/contract.entity';
import { ContractLevel } from './entities/contract-level.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Contract, ContractLevel])],
  controllers: [ContractController],
  providers: [ContractService],
  exports: [TypeOrmModule, ContractService],
})
export class ContractModule {}
