import { Controller, Get, Post, Body, Patch, Param, Delete, Query } from '@nestjs/common';
import { IncentivesService } from './incentives.service';
import { CreateIncentiveDto } from './dto/create-incentive.dto';
import { UpdateIncentiveDto } from './dto/update-incentive.dto';
import { PaginationDto } from 'src/common/dtos/pagination.dto';

@Controller('incentives')
export class IncentivesController {
    constructor(private readonly service: IncentivesService) {}

    @Post()
    create(@Body() createDto: CreateIncentiveDto) {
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

    @Patch(':id')
    update(@Param('id') id: string, @Body() updateDto: UpdateIncentiveDto) {
        return this.service.update(id, updateDto);
    }

    @Delete(':id')
    remove(@Param('id') id: string) {
        return this.service.remove(id);
    }
}
