import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { And, DataSource, Equal } from 'typeorm';
import { RequestContext, RequestUser } from 'src/common/context/request-context';
import { getClientName } from 'src/common/utils/client-name.util';
import { ownClientIds, visiblePolicyIds } from 'src/common/utils/agent-scope.util';
import { Claim } from '../claims/entities/claim.entity';
import { Client } from '../clients/entities/client.entity';
import { Policy } from '../policy/entities/policy.entity';
import { Sale } from '../sales/entities/sale.entity';
import { RecordType } from './record-type';

@Injectable()
export class RecordAccessService {
  constructor(private readonly dataSource: DataSource) {}

  get user(): RequestUser {
    return RequestContext.user!;
  }

  get isAgent(): boolean {
    return !!RequestContext.agentScope;
  }

  /** Devuelve cómo se llama el registro. Lo ajeno a un agente se responde como inexistente. */
  async labelOf(type: RecordType, id: string): Promise<string> {
    const { manager } = this.dataSource;
    const agent = RequestContext.agentScope;
    const options = { loadEagerRelations: false };
    let label: string | null | undefined;

    if (type === RecordType.POLICY) {
      const where = { id: agent ? And(Equal(id), visiblePolicyIds()) : id };
      label = (await manager.findOne(Policy, { ...options, where }))?.policyNumber;
    } else if (type === RecordType.CLAIM) {
      const where = { id, ...(agent && { policyId: visiblePolicyIds() }) };
      label = (await manager.findOne(Claim, { ...options, where }))?.claimNumber;
    } else if (type === RecordType.SALE) {
      const where = { id, ...(agent && { agentId: agent }) };
      label = (await manager.findOne(Sale, { ...options, where }))?.saleCode;
    } else {
      const where = { id: agent ? And(Equal(id), ownClientIds()) : id };
      const client = await manager.findOne(Client, { ...options, where, relations: ['realPerson', 'legalPerson'] });
      label = client && (getClientName(client) ?? id);
    }

    if (!label) throw new NotFoundException(`${type} with id ${id} not found`);
    return label;
  }

  /** Borrar algo de otro es sólo de administradores. */
  assertAuthor(createdBy?: string | null): void {
    if (createdBy !== this.user.id && !this.user.roles?.includes('admin')) throw new ForbiddenException('NOT_THE_AUTHOR');
  }
}
