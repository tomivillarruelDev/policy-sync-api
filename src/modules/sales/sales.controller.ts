import { Controller, Get, Post, Body, Patch, Param, Delete, Query } from '@nestjs/common';
import { SalesService } from './sales.service';
import { CreateSaleDto } from './dto/create-sale.dto';
import { UpdateSaleDto } from './dto/update-sale.dto';
import { PaginationDto } from 'src/common/dtos/pagination.dto';

@Controller(['sales/leads', 'sales'])
export class SalesController {
    constructor(private readonly service: SalesService) {}

    @Post()
    create(@Body() createDto: CreateSaleDto) {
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
    update(@Param('id') id: string, @Body() updateDto: UpdateSaleDto) {
        return this.service.update(id, updateDto);
    }

    @Delete(':id')
    remove(@Param('id') id: string) {
        return this.service.remove(id);
    }
}
