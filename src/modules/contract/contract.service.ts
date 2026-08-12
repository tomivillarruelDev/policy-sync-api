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
    const contractNumber = createContractDto.contractNumber || `CTR-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const contract = this.contractRepository.create({ ...createContractDto, contractNumber });
    return this.contractRepository.save(contract);
  }

  private readonly defaultRelations = [
    'agent',
    'agent.realPerson',
    'agency',
    'insurer',
    'insurer.legalPerson',
    'levels',
    'levels.branch',
    'levels.product',
  ];

  findAll() {
    return this.contractRepository.find({ relations: this.defaultRelations });
  }

  findOne(id: string) {
    return this.contractRepository.findOne({ where: { id }, relations: this.defaultRelations });
  }

  async update(id: string, updateContractDto: UpdateContractDto) {
    await this.contractRepository.update(id, updateContractDto);
    return this.findOne(id);
  }

  remove(id: string) {
    return this.contractRepository.delete(id);
  }
}
