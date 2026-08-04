import { Controller, Get, Post, Body, Patch, Param, Delete, Query } from '@nestjs/common';
import { CommissionsService } from './commissions.service';
import { CreateCommissionDto } from './dto/create-commission.dto';
import { UpdateCommissionDto } from './dto/update-commission.dto';
import { PaginationDto } from 'src/common/dtos/pagination.dto';
import { CreateCommissionSettlementDto } from './dto/create-commission-settlement.dto';
import { UpdateCommissionSettlementDto } from './dto/update-commission-settlement.dto';

@Controller('commission')
export class CommissionsController {
    constructor(private readonly service: CommissionsService) {}

    @Post()
    create(@Body() createDto: CreateCommissionDto) {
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
    update(@Param('id') id: string, @Body() updateDto: UpdateCommissionDto) {
        return this.service.update(id, updateDto);
    }

    @Delete(':id')
    remove(@Param('id') id: string) {
        return this.service.remove(id);
    }

    // Settlements

    @Post('settlements')
    createSettlement(@Body() createDto: CreateCommissionSettlementDto) {
        return this.service.createSettlement(createDto);
    }

    @Get('settlements')
    findAllSettlements(@Query() paginationDto: PaginationDto) {
        return this.service.findAllSettlements(paginationDto);
    }

    @Get('settlements/:id')
    findOneSettlement(@Param('id') id: string) {
        return this.service.findOneSettlement(id);
    }

    @Patch('settlements/:id')
    updateSettlement(@Param('id') id: string, @Body() updateDto: UpdateCommissionSettlementDto) {
        return this.service.updateSettlement(id, updateDto);
    }

    @Delete('settlements/:id')
    removeSettlement(@Param('id') id: string) {
        return this.service.removeSettlement(id);
    }
}
