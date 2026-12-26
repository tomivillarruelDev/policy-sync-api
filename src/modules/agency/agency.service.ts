import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Agency } from './entities/agency.entity';
import { CreateAgencyDto } from './dto/create-agency.dto';
import { UpdateAgencyDto } from './dto/update-agency.dto';

@Injectable()
export class AgencyService {
  constructor(
    @InjectRepository(Agency)
    private readonly agencyRepository: Repository<Agency>,
  ) {}

  create(createAgencyDto: CreateAgencyDto) {
    const code = createAgencyDto.code || `AGY-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const agency = this.agencyRepository.create({ ...createAgencyDto, code });
    return this.agencyRepository.save(agency);
  }

  findAll() {
    return this.agencyRepository.find({ order: { audit: { createdAt: 'DESC' }, id: 'ASC' } });
  }

  findOne(id: string) {
    return this.agencyRepository.findOne({ where: { id } });
  }

  async update(id: string, updateAgencyDto: UpdateAgencyDto) {
    await this.agencyRepository.update(id, updateAgencyDto);
    return this.findOne(id);
  }

  remove(id: string) {
    return this.agencyRepository.delete(id);
  }
}
