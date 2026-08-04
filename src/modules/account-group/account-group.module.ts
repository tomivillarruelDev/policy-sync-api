import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountGroupService } from './account-group.service';
import { AccountGroupController } from './account-group.controller';
import { AccountGroup } from './entities/account-group.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AccountGroup])],
  controllers: [AccountGroupController],
  providers: [AccountGroupService],
  exports: [TypeOrmModule, AccountGroupService],
})
export class AccountGroupModule {}
