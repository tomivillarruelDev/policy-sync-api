import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';

import { BaseService } from 'src/common/base/base.service';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';
import { PaginationDto } from 'src/common/dtos/pagination.dto';
import { PaginatedResult } from 'src/common/interfaces/paginated-result.interface';

import { SystemSetting } from './entities/setting.entity';
import { SettingDto } from './dto/setting.dto';
import { CreateSettingDto } from './dto/create-setting.dto';
import { UpdateSettingDto } from './dto/update-setting.dto';

@Injectable()
export class SettingService extends BaseService<SystemSetting, SettingDto> {
    constructor(
        @InjectRepository(SystemSetting)
        private readonly settingsRepository: Repository<SystemSetting>,
        private readonly dataSource: DataSource,
    ) {
        super(settingsRepository);
    }

    async create(createDto: CreateSettingDto): Promise<SettingDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(SystemSetting);
            const entity = repo.create({ ...createDto });
            const saved = await repo.save(entity);
            await qr.commitTransaction();
            return this.toDto(saved);
        } catch (error) {
            await qr.rollbackTransaction();
            handleDBErrors(error);
        } finally {
            await qr.release();
        }
    }

    async saveAll(settings: CreateSettingDto[]): Promise<SettingDto[]> {
        // Postgres rechaza la misma clave dos veces en un upsert: vale la última.
        const byKey = new Map(settings.map(setting => [setting.key, setting]));
        await this.settingsRepository.upsert([...byKey.values()], ['key']);
        return this.findAll();
    }

    async findAll(): Promise<SettingDto[]> {
        const entities = await super.findAll();
        return entities.map(item => this.toDto(item as unknown as SystemSetting));
    }

    async findAllPaginated(paginationDto: PaginationDto): Promise<PaginatedResult<SettingDto>> {
        const result = await super.findAllPaginated(paginationDto);
        return {
            ...result,
            data: result.data.map(item => this.toDto(item as unknown as SystemSetting)),
        };
    }

    async findOne(id: string): Promise<SettingDto> {
        const entity = await super.findOne(id);
        return this.toDto(entity as unknown as SystemSetting);
    }

    async findByKey(key: string): Promise<SettingDto> {
        const entity = await this.settingsRepository.findOne({ where: { key } });
        if (!entity) throw new NotFoundException(`Setting with key ${key} not found`);
        return this.toDto(entity);
    }

    async update(id: string, updateDto: UpdateSettingDto): Promise<SettingDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(SystemSetting);
            const entity = await repo.findOne({ where: { id } });

            if (!entity) throw new NotFoundException(`Setting with id ${id} not found`);

            Object.assign(entity, updateDto);
            await repo.save(entity);
            await qr.commitTransaction();
            return this.findOne(id);
        } catch (error) {
            await qr.rollbackTransaction();
            handleDBErrors(error);
        } finally {
            await qr.release();
        }
    }

    private toDto(entity: SystemSetting): SettingDto {
        return plainToInstance(SettingDto, entity, { excludeExtraneousValues: true });
    }
}
