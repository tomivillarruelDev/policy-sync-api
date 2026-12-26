import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { RolesGuard } from './auth/guards/roles.guard';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { RequestContext } from './common/context/request-context';
import { AuditSubscriber } from './common/subscribers/audit.subscriber';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CommonModule } from './common/common.module';
import { EnvConfiguration, JoiValidation } from './common/config/';
import { FilesModule } from './files/files.module';
import { AuthModule } from './auth/auth.module';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CacheModule } from '@nestjs/cache-manager';
import { PersonModule } from './modules/person/person.module';
import { InsurerModule } from './modules/insurer/insurer.module';
import { ProductModule } from './modules/product/product.module';
import { PlanModule } from './modules/plan/plan.module';
import { RiderModule } from './modules/rider/rider.module';
import { PolicyModule } from './modules/policy/policy.module';
import { AgentModule } from './modules/agent/agent.module';
import { BranchModule } from './modules/branch/branch.module';
import { ClientsModule } from './modules/clients/clients.module';
import { ClaimsModule } from './modules/claims/claims.module';
import { CommissionsModule } from './modules/commissions/commissions.module';
import { IncentivesModule } from './modules/incentives/incentives.module';
import { CashFlowsModule } from './modules/cash-flow/cash-flow.module';
import { QuotationsModule } from './modules/quotations/quotations.module';
import { SalesModule } from './modules/sales/sales.module';
import { SettingModule } from './modules/setting/setting.module';
import { PolicyImportsModule } from './modules/policy-imports/policy-imports.module';
import { ActivityModule } from './modules/activity/activity.module';
import { DirectoryController } from './modules/directory/directory.controller';
import { ReportBuilderModule } from './modules/report-builder/report-builder.module';
import { RecordsModule } from './modules/records/records.module';
import { ReportsModule } from './modules/reports/reports.module';

import { AgencyModule } from './modules/agency/agency.module';
import { AccountGroupModule } from './modules/account-group/account-group.module';
import { ContractModule } from './modules/contract/contract.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      load: [EnvConfiguration],
      validationSchema: JoiValidation,
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get<string>('databaseHost'),
        port: configService.get<number>('databasePort'),
        username: configService.get<string>('databaseUsername'),
        password: configService.get<string>('databasePassword'),
        database: configService.get<string>('databaseName'),
        entities: [__dirname + '/**/*.entity{.ts,.js}'],
        synchronize: true, // Solo para desarrollo, usar migraciones en producción
      }),
    }),
    CacheModule.register(),
    CommonModule,
    FilesModule,
    AuthModule,
    PersonModule,
    InsurerModule,
    ProductModule,
    PlanModule,
    RiderModule,
    PolicyModule,
    AgentModule,
    BranchModule,
    ClientsModule,
    ClaimsModule,
    CommissionsModule,
    IncentivesModule,
    CashFlowsModule,
    QuotationsModule,
    SalesModule,
    SettingModule,
    ReportsModule,
    RecordsModule,
    ReportBuilderModule,
    ActivityModule,
    PolicyImportsModule,
    AgencyModule,
    AccountGroupModule,
    ContractModule,
  ],
  controllers: [AppController, DirectoryController],
  providers: [
    AppService,
    // Todo queda protegido por defecto; sólo se abre lo marcado con @Public().
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    // Qué puede cada rol: ver auth/access.ts.
    { provide: APP_GUARD, useClass: RolesGuard },
    AuditSubscriber,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply((req: any, _res: any, next: () => void) => RequestContext.run(req, next)).forRoutes('{*splat}');
  }
}
