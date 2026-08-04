import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { CashFlowsService } from './cash-flow.service';
import { CreateCashFlowDto } from './dto/create-cash-flow.dto';
import { UpdateCashFlowDto } from './dto/update-cash-flow.dto';

@Controller('cash-flow')
export class CashFlowsController {
    constructor(private readonly service: CashFlowsService) {}

    @Post()
    create(@Body() createDto: CreateCashFlowDto) {
        return this.service.create(createDto);
    }

    @Get()
    findAll() {
        return this.service.findAll();
    }

    @Get(':id')
    findOne(@Param('id') id: string) {
        return this.service.findOne(id);
    }

    @Patch(':id')
    update(@Param('id') id: string, @Body() updateDto: UpdateCashFlowDto) {
        return this.service.update(id, updateDto);
    }

    @Delete(':id')
    remove(@Param('id') id: string) {
        return this.service.remove(id);
    }
}
