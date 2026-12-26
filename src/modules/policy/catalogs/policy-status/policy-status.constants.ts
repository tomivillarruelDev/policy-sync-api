/** Estados que el sistema necesita. El slug es estable; los nombres se muestran. */
export const POLICY_STATUSES = [
  { name: 'Quoted', slug: 'QUOTED', nameEs: 'Cotizada' },
  { name: 'Pending', slug: 'PENDING', nameEs: 'Pendiente' },
  { name: 'Pending Payment', slug: 'PENDING_PAYMENT', nameEs: 'Pendiente de pago' },
  { name: 'Active', slug: 'ACTIVE', nameEs: 'Vigente' },
  { name: 'In Grace', slug: 'IN_GRACE', nameEs: 'En gracia' },
  { name: 'Lapsed', slug: 'LAPSED', nameEs: 'Caduca' },
  { name: 'Cancelled', slug: 'CANCELLED', nameEs: 'Anulada' },
  { name: 'Expired', slug: 'EXPIRED', nameEs: 'Vencida' },
  { name: 'Renewed', slug: 'RENEWED', nameEs: 'Renovada' },
  { name: 'Non Renewed', slug: 'NON_RENEWED', nameEs: 'No Renovada' },
];
