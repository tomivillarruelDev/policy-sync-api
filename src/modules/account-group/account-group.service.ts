import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AccountGroup } from './entities/account-group.entity';
import { CreateAccountGroupDto } from './dto/create-account-group.dto';
import { UpdateAccountGroupDto } from './dto/update-account-group.dto';

@Injectable()
export class AccountGroupService {
  constructor(
    @InjectRepository(AccountGroup)
    private readonly accountGroupRepository: Repository<AccountGroup>,
  ) {}

  create(createAccountGroupDto: CreateAccountGroupDto) {
    const code = createAccountGroupDto.code || `GRP-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const accountGroup = this.accountGroupRepository.create({ ...createAccountGroupDto, code });
    return this.accountGroupRepository.save(accountGroup);
  }

  findAll() {
    return this.accountGroupRepository.find({ order: { audit: { createdAt: 'DESC' }, id: 'ASC' } });
  }

  findOne(id: string) {
    return this.accountGroupRepository.findOne({ where: { id } });
  }

  async update(id: string, updateAccountGroupDto: UpdateAccountGroupDto) {
    await this.accountGroupRepository.update(id, updateAccountGroupDto);
    return this.findOne(id);
  }

  remove(id: string) {
    return this.accountGroupRepository.delete(id);
  }
}
