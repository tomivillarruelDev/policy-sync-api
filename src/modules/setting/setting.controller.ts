import { Controller, Get, Post, Body, Patch, Param, Delete, Query } from '@nestjs/common';
import { SettingService } from './setting.service';
import { CreateSettingDto } from './dto/create-setting.dto';
import { SaveSettingsDto } from './dto/save-settings.dto';
import { UpdateSettingDto } from './dto/update-setting.dto';
import { PaginationDto } from 'src/common/dtos/pagination.dto';

@Controller(['options', 'setting'])
export class SettingController {
    constructor(private readonly service: SettingService) {}

    @Post()
    create(@Body() createDto: CreateSettingDto) {
        return this.service.create(createDto);
    }

    @Get()
    findAll(@Query() paginationDto: PaginationDto) {
        if (paginationDto.page || paginationDto.limit) {
            return this.service.findAllPaginated(paginationDto);
        }
        return this.service.findAll();
    }

    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.service.findOne(id);
    }

    @Patch()
    saveAll(@Body() { settings }: SaveSettingsDto) {
        return this.service.saveAll(settings);
    }

    @Patch(':id')
    update(@Param('id') id: string, @Body() updateDto: UpdateSettingDto) {
        return this.service.update(id, updateDto);
    }

    @Delete(':id')
    remove(@Param('id') id: string) {
        return this.service.remove(id);
    }
}
