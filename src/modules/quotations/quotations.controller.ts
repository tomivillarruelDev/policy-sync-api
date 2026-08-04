import { Controller, Get, Post, Body, Patch, Param, Delete, Query } from '@nestjs/common';
import { QuotationsService } from './quotations.service';
import { CreateQuotationDto } from './dto/create-quotation.dto';
import { UpdateQuotationDto } from './dto/update-quotation.dto';
import { PaginationDto } from 'src/common/dtos/pagination.dto';

@Controller('quotations')
export class QuotationsController {
    constructor(private readonly service: QuotationsService) {}

    @Post()
    create(@Body() createDto: CreateQuotationDto) {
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
    update(@Param('id') id: string, @Body() updateDto: UpdateQuotationDto) {
        return this.service.update(id, updateDto);
    }

    @Delete(':id')
    remove(@Param('id') id: string) {
        return this.service.remove(id);
    }
}
