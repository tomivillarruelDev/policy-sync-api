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
import { ChangeAgentDto } from './dto/change-agent.dto';
import { CancelPolicyDto } from './dto/cancel-policy.dto';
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

  // Rutas literales antes que ':id': Nest resuelve por orden de declaración.
  @Get('renewals')
  findRenewals() {
    return this.policyService.findRenewals();
  }

  @Get('installments')
  findInstallments() {
    return this.policyService.findInstallments();
  }

  @Post(':id/installments/:installmentId/payment')
  registerPayment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('installmentId', ParseUUIDPipe) installmentId: string,
  ) {
    return this.policyService.setInstallmentPaid(id, installmentId, true);
  }

  @Delete(':id/installments/:installmentId/payment')
  voidPayment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('installmentId', ParseUUIDPipe) installmentId: string,
  ) {
    return this.policyService.setInstallmentPaid(id, installmentId, false);
  }

  @Get(':id/agent-changes')
  findAgentChanges(@Param('id', ParseUUIDPipe) id: string) {
    return this.policyService.findAgentChanges(id);
  }

  @Post(':id/agent-changes')
  changeAgent(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ChangeAgentDto) {
    return this.policyService.changeAgent(id, dto);
  }

  @Post(':id/cancel')
  cancel(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CancelPolicyDto) {
    return this.policyService.cancel(id, dto);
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
