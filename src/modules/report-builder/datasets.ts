export type ColumnType = 'text' | 'number' | 'date';

interface Dataset {
  /** Tablas, con los alias que usan las columnas. */
  source: string;
  /** Fecha por la que se filtra. */
  date: string;
  /** clave -> [SQL, tipo]. La clave es también la del texto que se muestra: REPORT_COL_<clave>. */
  columns: Record<string, [string, ColumnType]>;
}

const POLICY_JOINS = `
  LEFT JOIN clients cl ON cl.id = p.client_id
  LEFT JOIN real_people cr ON cr.id = cl.real_person_id LEFT JOIN legal_people co ON co.id = cl.legal_person_id
  LEFT JOIN agents ag ON ag.id = p.agent_id LEFT JOIN real_people ar ON ar.id = ag.real_person_id
  LEFT JOIN insurers ins ON ins.id = p.insurer_id LEFT JOIN legal_people il ON il.id = ins.legal_person_id
  LEFT JOIN plans pl ON pl.id = p.plan_id LEFT JOIN products pr ON pr.id = pl.product_id LEFT JOIN branches b ON b.id = pr.branch_id
  LEFT JOIN policy_status ps ON ps.id = p.policy_status_id`;

const POLICY_COLUMNS: Dataset['columns'] = {
  policyNumber: ['p.policy_number', 'text'],
  insurerPolicyNumber: ['p.insurer_policy_number', 'text'],
  client: [`COALESCE(cr.first_name || ' ' || cr.last_name, co.organization_name)`, 'text'],
  agent: [`ar.first_name || ' ' || ar.last_name`, 'text'],
  insurer: ['il.organization_name', 'text'],
  branch: ['b.name', 'text'],
  product: ['pr.name', 'text'],
  plan: ['pl.name', 'text'],
  policyStatus: ['ps.name_es', 'text'],
  currency: ['p.currency', 'text'],
};

/** Todo el SQL está escrito acá: del navegador sólo llegan claves, que se buscan en estas tablas. */
export const DATASETS: Record<string, Dataset> = {
  policies: {
    source: `policies p ${POLICY_JOINS} WHERE p.deleted_at IS NULL`,
    date: 'p.issued_date',
    columns: {
      ...POLICY_COLUMNS,
      issuedDate: ['p.issued_date', 'date'],
      validityStart: ['p.validity_start', 'date'],
      validityEnd: ['p.validity_end', 'date'],
      netPremium: ['p.net_premium', 'number'],
      taxAmount: ['p.tax_amount', 'number'],
      totalPremium: ['p.total_premium', 'number'],
      sumInsured: ['p.sum_insured', 'number'],
      cancellationDate: ['p.cancellation_date', 'date'],
    },
  },
  installments: {
    source: `policy_installments i JOIN policies p ON p.id = i.policy_id ${POLICY_JOINS} WHERE p.deleted_at IS NULL AND i.deleted_at IS NULL`,
    date: 'i.due_date',
    columns: {
      ...POLICY_COLUMNS,
      installmentNumber: ['i.installment_number', 'number'],
      dueDate: ['i.due_date', 'date'],
      amount: ['i.amount', 'number'],
      paymentDate: ['i.payment_date', 'date'],
      installmentStatus: [`CASE WHEN i.status = 'PAID' THEN 'Pagada' WHEN i.status = 'CANCELLED' THEN 'Anulada'
        WHEN i.due_date < CURRENT_DATE THEN 'Vencida' ELSE 'Pendiente' END`, 'text'],
    },
  },
  commissions: {
    source: `commissions k LEFT JOIN policies p ON p.id = k.policy_id ${POLICY_JOINS}
      LEFT JOIN agents ka ON ka.id = k.agent_id LEFT JOIN real_people kr ON kr.id = ka.real_person_id WHERE k.deleted_at IS NULL`,
    date: 'k.due_date',
    columns: {
      ...POLICY_COLUMNS,
      currency: ['COALESCE(k.currency, p.currency)', 'text'],
      commissionAgent: [`COALESCE(kr.first_name || ' ' || kr.last_name, k.agent_name)`, 'text'],
      commissionKind: [`CASE WHEN k.kind = 'OVERRIDE' THEN 'De su equipo' ELSE 'Venta propia' END`, 'text'],
      commissionDate: ['k.due_date::date', 'date'],
      premium: ['k.premium_amount', 'number'],
      percentage: ['k.percentage', 'number'],
      commissionAmount: ['k.commission_amount', 'number'],
      commissionStatus: [`CASE k.status WHEN 'PENDING' THEN 'Pendiente' WHEN 'SETTLED' THEN 'Liquidada' WHEN 'PAID' THEN 'Pagada' ELSE 'Anulada' END`, 'text'],
    },
  },
  claims: {
    source: `claims c LEFT JOIN policies p ON p.id = c.policy_id ${POLICY_JOINS} WHERE c.deleted_at IS NULL`,
    date: 'c.incident_date',
    columns: {
      claimNumber: ['c.claim_number', 'text'],
      claimType: ['c.claim_type', 'text'],
      ...POLICY_COLUMNS,
      incidentDate: ['c.incident_date::date', 'date'],
      claimDate: ['c.claim_date::date', 'date'],
      amountClaimed: ['c.amount_claimed', 'number'],
      amountApproved: ['c.amount_approved', 'number'],
      claimStatus: [`CASE c.status WHEN 'IN_PROGRESS' THEN 'En proceso' WHEN 'COMPLETED' THEN 'Completado' ELSE 'Liquidado' END`, 'text'],
    },
  },
  cashFlow: {
    source: `cash_flows m LEFT JOIN policies p ON p.id = m.policy_id ${POLICY_JOINS} WHERE m.deleted_at IS NULL`,
    date: 'm.movement_date',
    columns: {
      movementDate: ['m.movement_date::date', 'date'],
      movementType: [`CASE WHEN m.type = 'EXPENSE' THEN 'Egreso' ELSE 'Ingreso' END`, 'text'],
      concept: ['m.concept', 'text'],
      category: ['m.category', 'text'],
      amount: ['m.amount', 'number'],
      currency: ['COALESCE(m.currency, p.currency)', 'text'],
      policyNumber: POLICY_COLUMNS.policyNumber,
      client: POLICY_COLUMNS.client,
      agent: POLICY_COLUMNS.agent,
    },
  },
};
