import { Controller, Get, Post, Body, Patch, Param, Delete, Query, Put, ParseUUIDPipe } from '@nestjs/common';
import { ClaimsService } from './claims.service';
import { CreateClaimDto } from './dto/create-claim.dto';
import { UpdateClaimDto } from './dto/update-claim.dto';
import { ClaimDetailsDto } from './dto/claim-details.dto';
import { PaginationDto } from 'src/common/dtos/pagination.dto';

@Controller('claims')
export class ClaimsController {
    constructor(private readonly service: ClaimsService) {}

    @Post()
    create(@Body() createDto: CreateClaimDto) {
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

    @Get(':id/details')
    findDetails(@Param('id', ParseUUIDPipe) id: string) {
        return this.service.findDetails(id);
    }

    @Put(':id/details')
    saveDetails(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ClaimDetailsDto) {
        return this.service.saveDetails(id, dto);
    }

    @Patch(':id')
    update(@Param('id') id: string, @Body() updateDto: UpdateClaimDto) {
        return this.service.update(id, updateDto);
    }

    @Delete(':id')
    remove(@Param('id') id: string) {
        return this.service.remove(id);
    }
}
