import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Contract } from './entities/contract.entity';
import { ContractLevel } from './entities/contract-level.entity';
import { CreateContractDto } from './dto/create-contract.dto';
import { UpdateContractDto } from './dto/update-contract.dto';

@Injectable()
export class ContractService {
  constructor(
    @InjectRepository(Contract)
    private readonly contractRepository: Repository<Contract>,
    @InjectRepository(ContractLevel)
    private readonly levelRepository: Repository<ContractLevel>,
  ) {}

  async create(createContractDto: any) {
    const { levels, ...contractData } = createContractDto;
    const contractNumber = contractData.contractNumber || `CTR-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    
    const contractEntity: Partial<Contract> = {
      ...contractData,
      contractNumber,
    };

    if (levels && Array.isArray(levels)) {
      contractEntity.levels = levels.map((lvl: any) => {
        const level = new ContractLevel();
        Object.assign(level, lvl);
        return level;
      });
    }

    const contract = this.contractRepository.create(contractEntity);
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

  async update(id: string, updateDto: any) {
    const { levels, ...contractData } = updateDto;

    // Actualizar campos del contrato
    const entity = await this.contractRepository.findOne({ where: { id }, relations: ['levels'] });
    if (!entity) throw new NotFoundException(`Contract with id ${id} not found`);

    // Actualizar campos escalares del contrato
    Object.assign(entity, contractData);
    await this.contractRepository.save(entity);

    // Si se enviaron niveles, reemplazar los existentes
    if (levels && Array.isArray(levels)) {
      // Eliminar niveles existentes
      await this.levelRepository.delete({ contractId: id });
      // Crear nuevos niveles
      for (const lvl of levels) {
        const newLevel = this.levelRepository.create({ ...lvl, contractId: id });
        await this.levelRepository.save(newLevel);
      }
    }

    return this.findOne(id);
  }

  remove(id: string) {
    return this.contractRepository.delete(id);
  }
}
