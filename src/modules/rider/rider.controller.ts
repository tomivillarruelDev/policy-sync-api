import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { RiderService } from './rider.service';
import { CreateRiderDto } from './dto/create-rider.dto';
import { UpdateRiderDto } from './dto/update-rider.dto';
import { PaginationDto } from 'src/common/dtos/pagination.dto';

// Se aceptan ambas rutas: el front histórico pega a /rider en singular.
@Controller(['riders', 'rider'])
export class RiderController {
  constructor(private readonly riderService: RiderService) { }

  @Post()
  create(@Body() createRiderDto: CreateRiderDto) {
    return this.riderService.create(createRiderDto);
  }

  @Get()
  findAll(@Query() paginationDto: PaginationDto) {
    return this.riderService.findAllPaginated(paginationDto);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.riderService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateRiderDto: UpdateRiderDto,
  ) {
    return this.riderService.update(id, updateRiderDto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.riderService.remove(id);
  }
}
