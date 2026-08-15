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
import { PolicyService } from './policy.service';
import { CreatePolicyDto } from './dto/create-policy.dto';
import { UpdatePolicyDto } from './dto/update-policy.dto';
import { PaginationDto } from 'src/common/dtos/pagination.dto';

@Controller('policies')
export class PolicyController {
  constructor(private readonly policyService: PolicyService) { }

  @Post()
  create(@Body() createPolicyDto: CreatePolicyDto) {
    return this.policyService.create(createPolicyDto);
  }

  @Get()
  findAll(@Query() paginationDto: PaginationDto) {
    return this.policyService.findAllPaginated(paginationDto);
  }

  @Get('latest')
  findLatest() {
    return this.policyService.findLatest(10);
  }

  @Get('dropdown')
  getDropdown() {
    return this.policyService.getDropdownOptions();
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.policyService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updatePolicyDto: UpdatePolicyDto,
  ) {
    return this.policyService.update(id, updatePolicyDto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.policyService.remove(id);
  }
}
