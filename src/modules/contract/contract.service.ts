import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Contract } from './entities/contract.entity';
import { CreateContractDto } from './dto/create-contract.dto';
import { UpdateContractDto } from './dto/update-contract.dto';

@Injectable()
export class ContractService {
  constructor(
    @InjectRepository(Contract)
    private readonly contractRepository: Repository<Contract>,
  ) {}

  create(createContractDto: CreateContractDto) {
    const contract = this.contractRepository.create(createContractDto);
    return this.contractRepository.save(contract);
  }

  findAll() {
    return this.contractRepository.find({ relations: ['levels'] });
  }

  findOne(id: string) {
    return this.contractRepository.findOne({ where: { id }, relations: ['levels'] });
  }

  async update(id: string, updateContractDto: UpdateContractDto) {
    await this.contractRepository.update(id, updateContractDto);
    return this.findOne(id);
  }

  remove(id: string) {
    return this.contractRepository.delete(id);
  }
}
