import { NotFoundException } from '@nestjs/common';
import { And, EntityManager, Equal, FindOperator, Raw } from 'typeorm';
import { RequestContext } from '../context/request-context';
import { Client } from '../../modules/clients/entities/client.entity';

/** Clientes de un agente: con póliza u oportunidad suya, o cargados por él. */
const CLIENTS_SQL = `
  SELECT client_id FROM policies WHERE agent_id = :scopeAgent AND deleted_at IS NULL AND client_id IS NOT NULL
  UNION SELECT client_id FROM sales WHERE agent_id = :scopeAgent AND deleted_at IS NULL AND client_id IS NOT NULL
  UNION SELECT id FROM clients WHERE created_by = :scopeUser`;

const params = () => ({ scopeAgent: RequestContext.agentScope, scopeUser: RequestContext.user?.id });

export const ownClientIds = (): FindOperator<any> => Raw(alias => `${alias} IN (${CLIENTS_SQL})`, params());

/** Cotizaciones que cargó él, o de sus clientes. */
export const ownQuotationIds = (): FindOperator<any> =>
  Raw(alias => `${alias} IN (SELECT id FROM quotations WHERE created_by = :scopeUser OR client_id IN (${CLIENTS_SQL}))`, params());

/** Enlazar un cliente ajeno se lo dejaría ver: se trata como inexistente. */
export async function assertOwnClient(manager: EntityManager, clientId?: string | null): Promise<void> {
  if (!clientId || !RequestContext.agentScope) return;
  const isOwn = await manager.exists(Client, { where: { id: And(Equal(clientId), ownClientIds()) }, loadEagerRelations: false });
  if (!isOwn) throw new NotFoundException(`Client with id ${clientId} not found`);
}
