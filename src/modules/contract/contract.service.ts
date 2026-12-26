import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Contract } from './entities/contract.entity';
import { ContractLevel } from './entities/contract-level.entity';
import { CreateContractDto } from './dto/create-contract.dto';
import { UpdateContractDto } from './dto/update-contract.dto';

/** Niveles de la estructura de ventas, contando al vendedor. */
export const MAX_HIERARCHY_LEVELS = 7;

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
    await this.assertHierarchy(contract);
    return this.contractRepository.save(contract);
  }

  /** Nadie puede ser superior de sí mismo, ni a través de otros, ni pasar de 7 niveles. */
  private async assertHierarchy({ id, agentId, insurerId, parentAgentId, isActive }: Contract): Promise<void> {
    if (!parentAgentId || isActive === false) return;

    const contracts = await this.contractRepository.find({
      where: { insurerId: insurerId ?? IsNull(), isActive: true },
      loadEagerRelations: false,
    });
    const links = contracts.filter(c => c.parentAgentId && c.id !== id);
    const superiors = (agent: string) => links.filter(c => c.agentId === agent).map(c => c.parentAgentId as string);
    const team = (agent: string) => links.filter(c => c.parentAgentId === agent).map(c => c.agentId);

    /** Niveles que hay desde `agent`, incluido, en una dirección. */
    const levels = (agent: string, next: (agent: string) => string[], depth = 1): number => {
      if (depth > MAX_HIERARCHY_LEVELS) return depth;
      return Math.max(depth, ...next(agent).map(other => levels(other, next, depth + 1)));
    };
    const reaches = (agent: string, seen = new Set<string>()): boolean => {
      if (agent === agentId) return true;
      if (seen.has(agent)) return false;
      seen.add(agent);
      return superiors(agent).some(other => reaches(other, seen));
    };

    if (reaches(parentAgentId)) throw new BadRequestException('CONTRACT_HIERARCHY_CYCLE');
    if (levels(parentAgentId, superiors) + levels(agentId, team) > MAX_HIERARCHY_LEVELS) {
      throw new BadRequestException('CONTRACT_HIERARCHY_TOO_DEEP');
    }
  }

  private readonly defaultRelations = [
    'agent',
    'agent.realPerson',
    'parentAgent',
    'parentAgent.realPerson',
    'agency',
    'insurer',
    'insurer.legalPerson',
    'levels',
    'levels.branch',
    'levels.product',
  ];

  findAll() {
    return this.contractRepository.find({ relations: this.defaultRelations, order: { audit: { createdAt: 'DESC' }, id: 'ASC' } });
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
    await this.assertHierarchy(entity);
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
