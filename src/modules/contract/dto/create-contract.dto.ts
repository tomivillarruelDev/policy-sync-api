export class CreateContractDto {
  contractNumber: string;
  agentId: string;
  agencyId?: string;
  insurerId?: string;
  startDate: string;
  endDate?: string;
  isActive?: boolean;
}
