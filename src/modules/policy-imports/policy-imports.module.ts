import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientsModule } from '../clients/clients.module';
import { PolicyModule } from '../policy/policy.module';
import { PolicyImport } from './policy-import.entity';
import { PolicyImportsController } from './policy-imports.controller';
import { PolicyImportsService } from './policy-imports.service';

@Module({
  imports: [TypeOrmModule.forFeature([PolicyImport]), PolicyModule, ClientsModule],
  controllers: [PolicyImportsController],
  providers: [PolicyImportsService],
})
export class PolicyImportsModule {}
