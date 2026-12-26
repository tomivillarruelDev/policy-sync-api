import { Client } from '../../modules/clients/entities/client.entity';

/** Nombre de la persona o razón social. `null` si no hay cliente o no se cargó. */
export function getClientName(client?: Client | null): string | null {
  if (client?.realPerson) {
    return `${client.realPerson.firstName ?? ''} ${client.realPerson.lastName ?? ''}`.trim() || null;
  }
  return client?.legalPerson?.organizationName ?? null;
}
