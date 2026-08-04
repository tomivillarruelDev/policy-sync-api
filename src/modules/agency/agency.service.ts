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
    const agency = this.agencyRepository.create(createAgencyDto);
    return this.agencyRepository.save(agency);
  }

  findAll() {
    return this.agencyRepository.find();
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
