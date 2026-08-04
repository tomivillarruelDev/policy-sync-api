import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';

import { BaseService } from 'src/common/base/base.service';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';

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
            const entity = repo.create({ ...createDto } as any);
            const saved = await repo.save(entity);
            await qr.commitTransaction();
            return this.toDto(saved as unknown as SystemSetting);
        } catch (error) {
            await qr.rollbackTransaction();
            handleDBErrors(error);
            throw error;
        } finally {
            await qr.release();
        }
    }

    async findAll(): Promise<SettingDto[]> {
        const entities = await super.findAll();
        return entities.map(item => this.toDto(item as unknown as SystemSetting));
    }

    async findOne(id: string): Promise<SettingDto> {
        const entity = await super.findOne(id);
        return this.toDto(entity as unknown as SystemSetting);
    }

    async update(id: string, updateDto: UpdateSettingDto): Promise<SettingDto> {
        const qr = this.dataSource.createQueryRunner();
        await qr.connect();
        await qr.startTransaction();

        try {
            const repo = qr.manager.getRepository(SystemSetting);
            const entity = await repo.findOne({ where: { id } as any });

            if (!entity) throw new NotFoundException(`Setting with id ${id} not found`);
            
            Object.assign(entity, updateDto);
            await repo.save(entity);
            await qr.commitTransaction();
            return this.findOne(id);
        } catch (error) {
            await qr.rollbackTransaction();
            handleDBErrors(error);
            throw error;
        } finally {
            await qr.release();
        }
    }

    private toDto(entity: SystemSetting): SettingDto {
        return plainToInstance(SettingDto, entity, { excludeExtraneousValues: true });
    }
}
