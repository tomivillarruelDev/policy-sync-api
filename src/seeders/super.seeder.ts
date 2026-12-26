import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { faker } from '@faker-js/faker';

import { InsurerService } from '../modules/insurer/insurer.service';
import { ProductService } from '../modules/product/product.service';
import { PlanService } from '../modules/plan/plan.service';
import { RiderService } from '../modules/rider/rider.service';
import { RealPersonService } from '../modules/person/services/real-person.service';
import { AgentService } from '../modules/agent/agent.service';
import { PolicyService } from '../modules/policy/policy.service';
import { BusinessType } from '../modules/policy/enums/business-type.enum';
import { CivilStatus } from '../modules/person/entities/civil-status.entity';
import { CreateClientDto } from '../modules/clients/dto/create-client.dto';
import { ClientsService } from '../modules/clients/clients.service';
import { CreateInsurerDto } from '../modules/insurer/dto/create-insurer.dto';
import { CreateAgentDto } from '../modules/agent/dto/create-agent.dto';
import { IdentificationType } from '../modules/person/common/identification/entity/identification-type.entity';
import { Gender } from '../modules/person/entities/gender.entity';
import { City } from '../modules/person/common/address/entities/city.entity';
import { BranchService } from '../modules/branch/branch.service';
import { Nationality } from '../modules/person/entities/nationality.entity';
import { RelationType } from '../modules/policy/catalogs/relation-type/relation-type.entity';
import { PropertyType } from '../modules/policy/catalogs/property-type/property-type.entity';
import { RoofMaterial } from '../modules/policy/catalogs/roof-material/roof-material.entity';

import { ClaimsService } from '../modules/claims/claims.service';
import { CommissionsService } from '../modules/commissions/commissions.service';
import { CashFlowService } from '../modules/cash-flow/cash-flow.service';
import { IncentivesService } from '../modules/incentives/incentives.service';
import { QuotationsService } from '../modules/quotations/quotations.service';
import { SalesService } from '../modules/sales/sales.service';
import { SettingService } from '../modules/setting/setting.service';

import { AgencyService } from '../modules/agency/agency.service';
import { AccountGroupService } from '../modules/account-group/account-group.service';
import { ContractService } from '../modules/contract/contract.service';

import { IdentificationSeeder } from './identification.seeder';
import { GenderSeeder } from './gender.seeder';
import { CivilStatusSeeder } from './civil-status.seeder';
import { NationalitySeeder } from './nationality.seeder';

// --- CATÁLOGOS Y DATOS REALISTAS PARA SEEDER ---

const REAL_INSURERS = [
    { name: 'Mapfre Argentina Seguros S.A.', code: 'INS-MAPFRE', executive: 'Carlos Eduardo Gómez', email: 'contacto@mapfre.com.ar' },
    { name: 'Zurich Insurance Company S.A.', code: 'INS-ZURICH', executive: 'Mariana López', email: 'info@zurich.com.ar' },
    { name: 'Sancor Cooperativa de Seguros', code: 'INS-SANCOR', executive: 'Roberto Fernández', email: 'atencion@sancorseguros.com' },
    { name: 'Allianz Argentina Cía de Seguros', code: 'INS-ALLIANZ', executive: 'Gonzalo Martínez', email: 'contacto@allianz.com.ar' },
    { name: 'La Segunda Seguros', code: 'INS-LASEGUNDA', executive: 'Patricia Rossi', email: 'servicio@lasegunda.com.ar' },
    { name: 'San Cristóbal Seguros', code: 'INS-SANCRISTOBAL', executive: 'Fernando Peralta', email: 'consultas@sancristobal.com.ar' },
    { name: 'Mercantil Andina Seguros', code: 'INS-MERCANTIL', executive: 'Alejandro Benítez', email: 'info@mercantilandina.com.ar' },
    { name: 'Federación Patronal Seguros', code: 'INS-FEDPATRONAL', executive: 'Esteban Di Pace', email: 'atencion@fedpat.com.ar' },
    { name: 'Seguros SURA S.A.', code: 'INS-SURA', executive: 'Valeria Morales', email: 'soporte@segurossura.com.ar' },
    { name: 'SMG Compañía de Seguros', code: 'INS-SMG', executive: 'Marcelo Castro', email: 'contacto@swissmedical.com.ar' },
];

const BRANCH_DEFINITIONS = [
    {
        name: 'Automotores',
        riskType: 'vehicle',
        products: [
            { name: 'Terceros Completo Premium', insuredAmount: 35000 },
            { name: 'Todo Riesgo con Franquicia', insuredAmount: 55000 },
            { name: 'Auto Scoring Platino', insuredAmount: 42000 },
            { name: 'Flotas Comerciales Colectivo', insuredAmount: 120000 },
        ],
    },
    {
        name: 'Combinado Familiar e Incendio',
        riskType: 'property',
        products: [
            { name: 'Hogar Seguro Total', insuredAmount: 250000 },
            { name: 'Protección Vivienda Plus', insuredAmount: 180000 },
            { name: 'Incendio y Contenido PyME', insuredAmount: 450000 },
        ],
    },
    {
        name: 'Salud Integral y Cuidados',
        riskType: 'medical',
        products: [
            { name: 'Salud Integral Familiar', insuredAmount: 100000 },
            { name: 'Gastos Médicos Mayores', insuredAmount: 300000 },
            { name: 'Plan Colectivo Salud Ejecutiva', insuredAmount: 500000 },
        ],
    },
    {
        name: 'Vida e Invalidez',
        riskType: 'life',
        products: [
            { name: 'Vida Protegida Individual', insuredAmount: 150000 },
            { name: 'Vida Colectiva Empresa', insuredAmount: 300000 },
            { name: 'Vida con Capitalización Ahorro', insuredAmount: 500000 },
        ],
    },
    {
        name: 'Responsabilidad Civil y Varios',
        riskType: 'other',
        products: [
            { name: 'RC Profesional Médicos y Abogados', insuredAmount: 200000 },
            { name: 'Accidentes Personales Trabajo', insuredAmount: 80000 },
            { name: 'Seguro Técnico de Equipos', insuredAmount: 120000 },
        ],
    },
];

const PLAN_TYPES = [
    { name: 'Plan Bronce Básica', deductible: 500 },
    { name: 'Plan Plata Estándar', deductible: 350 },
    { name: 'Plan Oro Alta Cobertura', deductible: 150 },
    { name: 'Plan Platino Cobertura Total', deductible: 0 },
];

const REAL_VEHICLES = [
    { brand: 'Toyota', models: ['Corolla 1.8 SEG', 'Hilux 2.8 SRV 4x4', 'Yaris 1.5 XLS', 'SW4 2.8 Diamond', 'Etios 1.5 XLS', 'RAV4 2.5 Hybrid'] },
    { brand: 'Volkswagen', models: ['Gol Trend 1.6 MSI', 'Amarok 3.0 V6 Extreme', 'Polo 1.6 Highline', 'Taos 250 TSI Comfortline', 'Nivus 200 TSI Hero', 'Vento 2.0 GLI'] },
    { brand: 'Peugeot', models: ['208 1.6 Feline', '2008 1.6 THP Sport', '3008 2.0 HDi GT Line', 'Partner 1.6 Confort'] },
    { brand: 'Fiat', models: ['Cronos 1.3 Precision', 'Toro 2.0 Volcano 4x4', 'Pulse 1.0 Impetus', 'Mobi 1.0 Like', 'Strada 1.3 Freedom'] },
    { brand: 'Chevrolet', models: ['Onix 1.0 Turbo Premier', 'Tracker 1.2 Turbo LTZ', 'S10 2.8 High Country 4x4', 'Cruze 1.4 Turbo LTZ'] },
    { brand: 'Ford', models: ['Ranger 3.0 V6 Limited', 'Territory 1.5 Titanium', 'Maverick 2.0 Lariat', 'Bronco Sport 2.0 Big Bend'] },
    { brand: 'Honda', models: ['HR-V 1.8 EXL', 'Civic 2.0 Touring', 'CR-V 2.4 LX'] },
    { brand: 'Nissan', models: ['Frontier 2.3 Bi-Turbo PRO-4X', 'Kicks 1.6 Exclusive', 'Versa 1.6 Exclusive'] },
    { brand: 'Renault', models: ['Kangoo 1.6 Express', 'Sandero 1.6 Stepway', 'Duster 1.3 Turbo Iconic', 'Alaskan 2.3 Iconic 4x4'] },
    { brand: 'Jeep', models: ['Renegade 1.8 Longitude', 'Compass 1.3 Turbo Limited', 'Commander 2.0 Overland 4x4'] },
    { brand: 'BMW', models: ['320i 2.0 M Sport', 'X3 2.0 xDrive30i', '118i 1.5 Sport Line'] },
    { brand: 'Audi', models: ['A3 2.0 TFSI Sedan', 'Q3 2.0 TFSI Sportback', 'A4 2.0 TFSI Stronic'] },
];

const REAL_STREETS = [
    'Av. Corrientes', 'Av. del Libertador', 'Av. Cabildo', 'Calle Florida', 'Av. Santa Fe',
    'Av. Belgrano', 'Av. Pellegrini', 'Av. Colón', 'Calle San Martín', 'Av. 9 de Julio',
    'Av. Maipú', 'Calle Mitre', 'Av. Rivadavia', 'Av. Las Heras', 'Calle Córdoba',
    'Av. Alvear', 'Av. Callao', 'Av. Independencia', 'Av. Entre Ríos', 'Av. San Juan',
    'Calle Lavalle', 'Av. Pueyrredón', 'Calle Tucumán', 'Av. Leandro N. Alem', 'Calle Reconquista',
];

const SPANISH_FIRST_NAMES = [
    'Santiago', 'Mateo', 'Sebastián', 'Lucas', 'Joaquín', 'Nicolás', 'Ignacio', 'Tomás', 'Benjamín', 'Martín',
    'Valentina', 'Sofía', 'Camila', 'Lucía', 'Martina', 'Emma', 'María', 'Julia', 'Isabella', 'Delfina',
    'Gonzalo', 'Esteban', 'Rodrigo', 'Facundo', 'Mariano', 'Agustín', 'Ezequiel', 'Franco', 'Julián', 'Gabriel',
    'Carolina', 'Florencia', 'Paula', 'Victoria', 'Mariana', 'Natalia', 'Daniela', 'Rocío', 'Micaela', 'Agustina'
];

const SPANISH_LAST_NAMES = [
    'González', 'Rodríguez', 'Gómez', 'Fernández', 'López', 'Díaz', 'Martínez', 'Pérez', 'García', 'Sánchez',
    'Romero', 'Sosa', 'Álvarez', 'Torres', 'Ruiz', 'Ramírez', 'Flores', 'Benítez', 'Acosta', 'Medina',
    'Herrera', 'Aguirre', 'Pereyra', 'Gutiérrez', 'Giménez', 'Molina', 'Silva', 'Castro', 'Rojas', 'Ortiz'
];

const sanitizeEmail = (str: string): string => {
    return str
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '');
};

@Injectable()
export class SuperSeeder {
    private readonly logger = new Logger(SuperSeeder.name);

    /**
     * Fallos por sección, con un ejemplo del motivo.
     *
     * El seeder envolvía cada creación en `catch (e) {}`, así que un DTO que
     * rechazaba un campo hacía desaparecer el registro sin dejar rastro y el
     * seeder terminaba diciendo "completado con éxito". Acá se acumulan y se
     * imprimen al final.
     */
    private readonly fallos = new Map<string, { total: number; ejemplo: string }>();

    private contarFallo(seccion: string, error: any): void {
        const motivo = Array.isArray(error?.response?.message)
            ? error.response.message.join(', ')
            : error?.response?.message || error?.message || String(error);

        const actual = this.fallos.get(seccion);
        if (actual) actual.total++;
        else this.fallos.set(seccion, { total: 1, ejemplo: motivo });
    }

    private reportarFallos(): void {
        if (this.fallos.size === 0) {
            this.logger.log('✅ Sin registros descartados.');
            return;
        }
        this.logger.warn('⚠️  Registros descartados durante el seeding:');
        for (const [seccion, { total, ejemplo }] of this.fallos) {
            this.logger.warn(`   ${seccion}: ${total} — ej: ${ejemplo}`);
        }
    }

    constructor(
        private readonly insurerService: InsurerService,
        private readonly branchService: BranchService,
        private readonly productService: ProductService,
        private readonly planService: PlanService,
        private readonly riderService: RiderService,
        private readonly realPersonService: RealPersonService,
        private readonly clientsService: ClientsService,
        private readonly agentService: AgentService,
        private readonly policyService: PolicyService,
        private readonly claimsService: ClaimsService,
        private readonly commissionsService: CommissionsService,
        private readonly cashFlowService: CashFlowService,
        private readonly incentivesService: IncentivesService,
        private readonly quotationsService: QuotationsService,
        private readonly salesService: SalesService,
        private readonly settingService: SettingService,
        private readonly agencyService: AgencyService,
        private readonly accountGroupService: AccountGroupService,
        private readonly contractService: ContractService,
        private readonly dataSource: DataSource,
        @InjectRepository(IdentificationType)
        private readonly identificationTypeRepo: Repository<IdentificationType>,
        @InjectRepository(City)
        private readonly cityRepo: Repository<City>,
        @InjectRepository(Gender)
        private readonly genderRepo: Repository<Gender>,
        @InjectRepository(CivilStatus)
        private readonly civilStatusRepo: Repository<CivilStatus>,
        private readonly identificationSeeder: IdentificationSeeder,
        private readonly genderSeeder: GenderSeeder,
        private readonly civilStatusSeeder: CivilStatusSeeder,
        @InjectRepository(Nationality)
        private readonly nationalityRepo: Repository<Nationality>,
        private readonly nationalitySeeder: NationalitySeeder,
        @InjectRepository(RelationType)
        private readonly relationTypeRepo: Repository<RelationType>,
        @InjectRepository(PropertyType)
        private readonly propertyTypeRepo: Repository<PropertyType>,
        @InjectRepository(RoofMaterial)
        private readonly roofMaterialRepo: Repository<RoofMaterial>,
    ) { }

    async seed() {
        this.logger.log('═══════════════════════════════════════════════════════════════');
        this.logger.log('  🚀 INICIANDO SUPER SEEDER ULTRA-REALISTA DE ADMINSEG');
        this.logger.log('═══════════════════════════════════════════════════════════════');

        // Configuración de cantidades
        const targetPolicies = parseInt(process.env.SEED_NUM_POLICIES || process.env.NUM_POLICIES || '1000', 10);
        const NUM_POLICIES = isNaN(targetPolicies) ? 1000 : targetPolicies;
        const NUM_AGENTS = 30;
        const NUM_CLIENTS = 250;

        // --- 0. Limpiar datos generados anteriormente ---
        await this.cleanExistingData();

        // --- Executar seeders de catálogos base ---
        await this.identificationSeeder.seed();
        await this.genderSeeder.seed();
        await this.civilStatusSeeder.seed();
        await this.nationalitySeeder.seed();

        // --- Cargar catálogos desde la BD ---
        const genders = await this.genderRepo.find();
        const civilStatuses = await this.civilStatusRepo.find();
        const nationalities = await this.nationalityRepo.find();
        const identTypes = await this.identificationTypeRepo.find();
        const dniType = identTypes.find(t => t.name === 'DNI') || identTypes[0];
        const rucType = identTypes.find(t => t.name === 'RUC' || t.name === 'CUIT') || dniType;

        const relationTypes = await this.relationTypeRepo.find();
        const propertyTypes = await this.propertyTypeRepo.find();
        const roofMaterials = await this.roofMaterialRepo.find();
        const vehicleUsages = await this.dataSource.getRepository('VehicleUsage').find();
        const vehicleTypes = await this.dataSource.getRepository('VehicleType').find();
        const policyStatuses = await this.dataSource.getRepository('PolicyStatus').find();
        const policyCategories = await this.dataSource.getRepository('PolicyCategory').find();

        const activeStatus = policyStatuses.find((s: any) => s.slug === 'ACTIVE') || policyStatuses[0];
        const expiredStatus = policyStatuses.find((s: any) => s.slug === 'EXPIRED') || activeStatus;
        const cancelledStatus = policyStatuses.find((s: any) => s.slug === 'CANCELLED') || activeStatus;
        const quotedStatus = policyStatuses.find((s: any) => s.slug === 'QUOTED') || activeStatus;
        const pendingStatus = policyStatuses.find((s: any) => s.slug === 'PENDING') || activeStatus;
        const renewedStatus = policyStatuses.find((s: any) => s.slug === 'RENEWED') || activeStatus;

        const individualCategory = policyCategories.find((c: any) => c.slug === 'INDIVIDUAL') || policyCategories[0];

        // Ubicación
        this.logger.log('🌍 Buscando Ciudades...');
        const findCities = (where = {}) => this.cityRepo.find({
            where,
            relations: ['state', 'state.country'],
            take: 20,
        });
        // Calles, teléfonos y documentos son argentinos: las ciudades también.
        let cities = await findCities({ state: { country: { code: 'AR' } } });
        if (!cities.length) cities = await findCities();

        if (!cities || cities.length === 0) {
            throw new Error('No se encontraron ciudades. Ejecuta "npm run seed:location" primero.');
        }

        const primaryCity = cities[0];
        const cityId = primaryCity.id;
        const countryId = primaryCity.state?.country?.id;

        // 1. ASEGURADORAS REALES
        this.logger.log(`🏢 [1/7] Creando/Cargando ${REAL_INSURERS.length} Aseguradoras Reales...`);
        const insurers: any[] = [];
        for (const insData of REAL_INSURERS) {
            let insurer: any;
            try {
                insurer = await this.insurerService.create({
                    code: insData.code,
                    executive: insData.executive,
                    organizationName: insData.name,
                    socialReason: insData.name,
                    emails: [{ account: insData.email }],
                    addresses: [{ street: faker.helpers.arrayElement(REAL_STREETS), streetNumber: faker.number.int({ min: 100, max: 9999 }).toString(), cityId }],
                    phoneNumbers: [{ number: `+54 11 ${faker.number.int({ min: 4000, max: 4999 })}-${faker.number.int({ min: 1000, max: 9999 })}` }],
                    identifications: rucType ? [{ typeId: rucType.id, value: `30-${faker.number.int({ min: 50000000, max: 79999999 })}-8` }] : [],
                } as CreateInsurerDto);
            } catch {
                const allInsurers = await this.dataSource.getRepository('Insurer').find();
                insurer = allInsurers.find((i: any) => i.code === insData.code) || allInsurers[0];
            }
            if (insurer) insurers.push(insurer);
        }

        // 2. RAMOS REALES
        this.logger.log(`🏷️  [2/7] Creando Ramos y Estructura de Productos...`);
        const branches: any[] = [];
        for (const insurer of insurers) {
            for (const branchDef of BRANCH_DEFINITIONS) {
                try {
                    const branch = await this.branchService.create({
                        name: `${branchDef.name} (${insurer.organizationName || insurer.name})`,
                        code: `BR-${insurer.code.replace('INS-', '')}-${branchDef.riskType.toUpperCase()}-${faker.string.numeric(3)}`,
                        insurerId: insurer.id,
                        riskType: branchDef.riskType as any,
                    });
                    branches.push({ ...branch, insurerId: insurer.id, productsDef: branchDef.products });
                } catch (e) { this.contarFallo('ramos', e); }
            }
        }

        // 3. PRODUCTOS REALES
        this.logger.log(`📦 [3/7] Creando Productos de Seguros...`);
        const products: any[] = [];
        for (const branch of branches) {
            for (const prodDef of branch.productsDef) {
                try {
                    const product = await this.productService.create({
                        name: prodDef.name,
                        code: `PRD-${faker.string.uuid().substring(0, 8).toUpperCase()}`,
                        branchId: branch.id,
                        insuredAmount: prodDef.insuredAmount,
                        insurerId: branch.insurerId,
                    });
                    products.push({ ...product, branch });
                } catch (e) { this.contarFallo('productos', e); }
            }
        }

        // 4. PLANES REALES
        this.logger.log(`📋 [4/7] Creando Planes de Cobertura...`);
        const plans: any[] = [];
        for (const product of products) {
            for (const planDef of PLAN_TYPES) {
                try {
                    const plan = await this.planService.create({
                        name: planDef.name,
                        code: `PLN-${faker.string.uuid().substring(0, 8).toUpperCase()}`,
                        deductibleOne: planDef.deductible,
                        productId: product.id,
                    });
                    plans.push({ ...plan, product });
                } catch (e) { this.contarFallo('planes', e); }
            }
        }

        // 4.2 COBERTURAS ADICIONALES (RIDERS)
        // Cuelgan del Producto, al mismo nivel que el Plan, segun la jerarquia
        // Aseguradora -> Ramo -> Producto -> Coberturas Adicionales / Plan.
        this.logger.log(`🧩 Creando Coberturas Adicionales del catalogo...`);
        const RIDER_TYPES = [
            { name: 'Auxilio Mecanico 24hs', description: 'Remolque y asistencia en ruta las 24 horas.', defaultPrice: 1200 },
            { name: 'Auto Sustituto', description: 'Vehiculo de reemplazo mientras dura la reparacion.', defaultPrice: 2400 },
            { name: 'Cristales Completos', description: 'Reposicion de parabrisas, luneta y ventanillas.', defaultPrice: 1800 },
            { name: 'Granizo y Fenomenos Climaticos', description: 'Cobertura por danos de granizo, viento e inundacion.', defaultPrice: 3200 },
            { name: 'Responsabilidad Civil Ampliada', description: 'Extension del limite de responsabilidad frente a terceros.', defaultPrice: 2800 },
            { name: 'Robo de Contenido', description: 'Cubre el contenido del inmueble ante robo con violencia.', defaultPrice: 2100 },
        ];
        const riders: any[] = [];
        for (const product of products) {
            for (const riderDef of faker.helpers.arrayElements(RIDER_TYPES, faker.number.int({ min: 2, max: 4 }))) {
                try {
                    const rider = await this.riderService.create({
                        name: riderDef.name,
                        description: riderDef.description,
                        defaultPrice: riderDef.defaultPrice,
                        productId: product.id,
                    });
                    riders.push({ ...rider, product });
                } catch (e) {
                    this.contarFallo('riders', e);
                }
            }
        }
        this.logger.log(`   ${riders.length} coberturas adicionales creadas.`);

        // 4.5 AGENCIAS Y CUENTAS / GRUPOS DE CLIENTES
        this.logger.log(`🏢 Creando Agencias y Cuentas/Grupos...`);
        const realAgenciesData = [
            { code: 'AGE-001', name: 'Agencia Central Buenos Aires', licenseNumber: 'AG-1001' },
            { code: 'AGE-002', name: 'Agencia Córdoba Norte', licenseNumber: 'AG-1002' },
            { code: 'AGE-003', name: 'Agencia Rosario Litoral', licenseNumber: 'AG-1003' },
            { code: 'AGE-004', name: 'Agencia Mendoza Cuyo', licenseNumber: 'AG-1004' },
        ];
        const agencies: any[] = [];
        for (const ag of realAgenciesData) {
            try {
                const agency = await this.agencyService.create(ag);
                agencies.push(agency);
            } catch (e) { this.contarFallo('agencias', e); }
        }

        const realGroupsData = [
            { code: 'GRP-TECH', name: 'Grupo Corporativo Tech & Solutions', description: 'Pólizas colectivas de empleados de tecnología' },
            { code: 'GRP-LOG', name: 'Grupo Logística y Transporte del Plata', description: 'Flotas comerciales e infraestructura' },
            { code: 'GRP-MED', name: 'Grupo Red Médica Integral', description: 'Seguros colectivos de salud y responsabilidad civil' },
            { code: 'GRP-FIN', name: 'Grupo Finanzas & Servicios S.A.', description: 'Cartera VIP de seguros patrimoniales' },
            { code: 'GRP-FRANQ', name: 'Grupo Franquicias Gastronómicas', description: 'Combinados familiares y PyME' },
        ];
        const accountGroups: any[] = [];
        for (const grp of realGroupsData) {
            try {
                const group = await this.accountGroupService.create(grp);
                accountGroups.push(group);
            } catch (e) { this.contarFallo('cuentas/grupos', e); }
        }

        // 5. AGENTES REALES
        this.logger.log(`🧑‍💼 [5/7] Generando ${NUM_AGENTS} Agentes de Seguros...`);
        const agents: any[] = [];
        /** `agentId:insurerId` -> contractId, para enlazar cada comisión con su contrato. */
        const contractIds = new Map<string, string>();
        /** insurerId -> agentes con contrato: sólo ellos pueden vender sus pólizas. */
        const agentsByInsurer = new Map<string, any[]>();
        for (let m = 0; m < NUM_AGENTS; m++) {
            const firstName = faker.helpers.arrayElement(SPANISH_FIRST_NAMES);
            const lastName = faker.helpers.arrayElement(SPANISH_LAST_NAMES);
            const agentCode = `AGT-${1000 + m}`;
            const selectedAgency = faker.helpers.arrayElement(agencies);
            const agent = await this.agentService.create({
                agentCode,
                licenseNumber: `MAT-${faker.number.int({ min: 50000, max: 99999 })}`,
                firstName,
                lastName,
                emails: [{ account: `${sanitizeEmail(firstName)}.${sanitizeEmail(lastName)}${m}@productor.com.ar` }],
                addresses: [{ street: faker.helpers.arrayElement(REAL_STREETS), streetNumber: faker.number.int({ min: 100, max: 4000 }).toString(), cityId }],
                phoneNumbers: [{ number: `+54 9 11 ${faker.number.int({ min: 3000, max: 6999 })}-${faker.number.int({ min: 1000, max: 9999 })}` }],
                birthDate: faker.date.birthdate({ min: 25, max: 65, mode: 'age' }),
                genderId: faker.helpers.arrayElement(genders)?.id,
                identifications: dniType ? [{ typeId: dniType.id, value: faker.number.int({ min: 20000000, max: 45000000 }).toString() }] : [],
                agencyId: selectedAgency?.id,
            } as any);
            agents.push(agent);

            // Tres aseguradoras por agente, rotando para que ninguna quede sin agentes.
            const agentInsurers = [0, 1, 2]
                .map(k => insurers[(m + k) % insurers.length])
                .filter((ins, idx, all) => ins && all.indexOf(ins) === idx);
            for (const [k, insurer] of agentInsurers.entries()) {
                try {
                    const contract = await this.contractService.create({
                        contractNumber: `CTR-${agentCode}-${k + 1}`,
                        agentId: agent.id,
                        agencyId: selectedAgency?.id,
                        insurerId: insurer.id,
                        startDate: new Date('2024-01-01'),
                        levels: [
                            { levelName: 'Nivel Senior Productor', commissionPercentage: 15 },
                            { levelName: 'Nivel Junior Asistente', commissionPercentage: 8 },
                        ],
                    } as any);
                    // El contrato define el % de comisión del agente, así que se
                    // guarda para enlazarlo desde cada comisión (ver mapa §3.5).
                    contractIds.set(`${agent.id}:${insurer.id}`, (contract as any)?.id);
                    agentsByInsurer.set(insurer.id, [...(agentsByInsurer.get(insurer.id) ?? []), agent]);
                } catch (e) { this.contarFallo('contratos de agente', e); }
            }
        }

        // 6. CLIENTES REALES
        this.logger.log(`👥 [6/7] Generando ${NUM_CLIENTS} Clientes (Personas Físicas y Jurídicas)...`);
        const clients: any[] = [];
        for (let n = 0; n < NUM_CLIENTS; n++) {
            const firstName = faker.helpers.arrayElement(SPANISH_FIRST_NAMES);
            const lastName = faker.helpers.arrayElement(SPANISH_LAST_NAMES);
            const dniVal = faker.number.int({ min: 18000000, max: 48000000 }).toString();
            const client = await this.clientsService.create({
                firstName,
                lastName,
                emails: [{ account: `${sanitizeEmail(firstName)}.${sanitizeEmail(lastName)}${n}@gmail.com` }],
                addresses: [{ street: faker.helpers.arrayElement(REAL_STREETS), streetNumber: faker.number.int({ min: 100, max: 5000 }).toString(), cityId }],
                phoneNumbers: [{ number: `+54 9 11 ${faker.number.int({ min: 3000, max: 6999 })}-${faker.number.int({ min: 1000, max: 9999 })}` }],
                birthDate: faker.date.birthdate({ min: 18, max: 78, mode: 'age' }),
                genderId: faker.helpers.arrayElement(genders)?.id,
                civilStatusId: faker.helpers.arrayElement(civilStatuses)?.id,
                nationalityId: faker.helpers.arrayElement(nationalities)?.id,
                identifications: dniType ? [{ typeId: dniType.id, value: dniVal }] : [],
                isActive: true,
            } as CreateClientDto);
            clients.push(client);
        }

        // Obtener personas reales para beneficiarios/dependientes
        const realPersonRepo = this.dataSource.getRepository('RealPerson');
        const allRealPersons = await realPersonRepo.find();

        // 7. GENERACIÓN MASIVA DE PÓLIZAS CON FECHAS Y ESTADOS REALISTAS
        this.logger.log(`📜 [7/7] Generando ${NUM_POLICIES} Pólizas Ultra-Realistas con Cuotas e Historial...`);
        let createdPolicies = 0;
        const createdPolicyEntities: any[] = [];
        const now = new Date();
        /** Pólizas RENEWED que todavía no tienen una sucesora que las enlace. */
        const pendingSuccessor: any[] = [];

        for (let p = 0; p < NUM_POLICIES; p++) {
            // Una renovación hereda cliente, agente y plan, y arranca cuando
            // termina la anterior.
            const previous = pendingSuccessor.length && Math.random() < 0.5
                ? pendingSuccessor.shift()
                : undefined;
            const client = previous?.client ?? faker.helpers.arrayElement(clients);
            const planObj = previous?.planObj ?? faker.helpers.arrayElement(plans);
            const branch = planObj.product.branch;
            const agent = previous?.agent
                ?? faker.helpers.arrayElement(agentsByInsurer.get(branch.insurerId) ?? agents);
            const riskType = branch.riskType?.toString().toLowerCase() || 'other';

            const daysOffset = faker.number.int({ min: -900, max: 30 });
            const validityStart = previous
                ? new Date(previous.validityEnd)
                : new Date(now.getTime() + (daysOffset + faker.number.int({ min: 0, max: 5 })) * 86400000);
            const issuedDate = previous
                ? new Date(validityStart.getTime() - 5 * 86400000)
                : new Date(now.getTime() + daysOffset * 86400000);

            const durationMonths = faker.helpers.arrayElement([6, 12]);
            const validityEnd = new Date(validityStart);
            validityEnd.setMonth(validityEnd.getMonth() + durationMonths);

            const renewalDate = new Date(validityEnd);

            let selectedStatus: any;
            const businessType = previous ? BusinessType.RENEWAL : BusinessType.NEW_BUSINESS;

            if (validityEnd.getTime() < now.getTime()) {
                const statusRoll = Math.random();
                if (statusRoll < 0.75) {
                    selectedStatus = expiredStatus;
                } else {
                    selectedStatus = renewedStatus;
                }
            } else if (validityStart.getTime() <= now.getTime() && now.getTime() <= validityEnd.getTime()) {
                const statusRoll = Math.random();
                if (statusRoll < 0.85) {
                    selectedStatus = activeStatus;
                } else if (statusRoll < 0.93) {
                    selectedStatus = cancelledStatus;
                } else {
                    selectedStatus = pendingStatus;
                }
            } else {
                const statusRoll = Math.random();
                selectedStatus = statusRoll < 0.6 ? quotedStatus : pendingStatus;
            }

            const categoryRoll = Math.random();
            let selectedCategory = individualCategory;
            if (categoryRoll > 0.90) {
                const groupCat = policyCategories.find((c: any) => c.slug === 'GROUP');
                if (groupCat) selectedCategory = groupCat;
            } else if (categoryRoll > 0.80) {
                const motherCat = policyCategories.find((c: any) => c.slug === 'CORPORATE_MOTHER');
                if (motherCat) selectedCategory = motherCat;
            }

            const currency = faker.helpers.arrayElement(['USD', 'ARS', 'USD']);
            let basePremium = 0;

            if (riskType === 'vehicle') basePremium = faker.number.int({ min: 800, max: 4500 });
            else if (riskType === 'property') basePremium = faker.number.int({ min: 600, max: 3500 });
            else if (riskType === 'medical') basePremium = faker.number.int({ min: 1000, max: 6000 });
            else if (riskType === 'life') basePremium = faker.number.int({ min: 500, max: 4000 });
            else basePremium = faker.number.int({ min: 400, max: 2500 });

            if (currency === 'ARS') basePremium *= 1000;

            const netPremium = basePremium;
            const taxAmount = Math.round(netPremium * 0.21 * 100) / 100;
            const totalPremium = Math.round((netPremium + taxAmount) * 100) / 100;
            const commissionPercentage = faker.number.int({ min: 8, max: 18 });

            const paymentFrequency = faker.helpers.arrayElement(['MONTHLY', 'QUARTERLY', 'SEMI_ANNUAL', 'ANNUAL']);
            let numInstallments = 12;
            if (paymentFrequency === 'QUARTERLY') numInstallments = durationMonths === 12 ? 4 : 2;
            else if (paymentFrequency === 'SEMI_ANNUAL') numInstallments = durationMonths === 12 ? 2 : 1;
            else if (paymentFrequency === 'ANNUAL') numInstallments = 1;
            else numInstallments = durationMonths;

            const installmentAmount = Math.round((totalPremium / numInstallments) * 100) / 100;
            const installments: any[] = [];
            const monthsStep = durationMonths / numInstallments;

            for (let i = 1; i <= numInstallments; i++) {
                const instDueDate = new Date(validityStart);
                instDueDate.setMonth(instDueDate.getMonth() + Math.floor((i - 1) * monthsStep));

                let instStatus = 'PENDING';
                let paymentDate: string | undefined = undefined;

                if (selectedStatus.slug === 'CANCELLED' && instDueDate.getTime() > now.getTime() - 90 * 86400000) {
                    instStatus = 'CANCELLED';
                } else if (instDueDate.getTime() < now.getTime()) {
                    if (Math.random() < 0.92) {
                        instStatus = 'PAID';
                        const pDate = new Date(instDueDate.getTime() + faker.number.int({ min: 0, max: 7 }) * 86400000);
                        paymentDate = pDate.toISOString();
                    } else {
                        instStatus = 'OVERDUE';
                    }
                }

                installments.push({
                    installmentNumber: i,
                    dueDate: instDueDate.toISOString(),
                    amount: installmentAmount,
                    status: instStatus,
                    paymentDate,
                });
            }

            let vehicles: any[] | undefined = undefined;
            let properties: any[] | undefined = undefined;
            let dependents: any[] | undefined = undefined;
            let beneficiaries: any[] | undefined = undefined;
            let calculatedSumInsured = planObj.product.insuredAmount || 50000;

            if (riskType === 'vehicle') {
                const vehBrandObj = faker.helpers.arrayElement(REAL_VEHICLES);
                const vehModel = faker.helpers.arrayElement(vehBrandObj.models);
                const vehicleYear = faker.number.int({ min: 2014, max: 2025 });
                const insuredVal = faker.number.int({ min: 12000, max: 65000 }) * (currency === 'ARS' ? 1000 : 1);
                calculatedSumInsured = insuredVal;

                vehicles = [{
                    usageTypeId: faker.helpers.arrayElement(vehicleUsages)?.id,
                    vehicleTypeId: faker.helpers.arrayElement(vehicleTypes)?.id,
                    brand: vehBrandObj.brand,
                    model: vehModel,
                    vehicleVersion: 'Full Spec',
                    year: vehicleYear,
                    plate: `${faker.string.alpha({ length: 2, casing: 'upper' })} ${faker.number.int({ min: 100, max: 999 })} ${faker.string.alpha({ length: 2, casing: 'upper' })}`,
                    chassis: faker.string.alphanumeric(17).toUpperCase(),
                    engine: faker.string.alphanumeric(12).toUpperCase(),
                    insuredValue: insuredVal,
                    countryId: countryId,
                    address: `${faker.helpers.arrayElement(REAL_STREETS)} ${faker.number.int({ min: 100, max: 4000 })}`,
                }];
            } else if (riskType === 'property') {
                const buildingSum = faker.number.int({ min: 100000, max: 400000 }) * (currency === 'ARS' ? 1000 : 1);
                const contentSum = faker.number.int({ min: 20000, max: 80000 }) * (currency === 'ARS' ? 1000 : 1);
                const theftSum = faker.number.int({ min: 5000, max: 30000 }) * (currency === 'ARS' ? 1000 : 1);
                calculatedSumInsured = buildingSum + contentSum + theftSum;

                properties = [{
                    cityId: cityId,
                    street: faker.helpers.arrayElement(REAL_STREETS),
                    streetNumber: faker.number.int({ min: 100, max: 5000 }).toString(),
                    hasAlarm: faker.datatype.boolean(),
                    hasReinforcedDoor: faker.datatype.boolean(),
                    windowBars: faker.datatype.boolean(),
                    buildingFireSum: buildingSum,
                    contentFireSum: contentSum,
                    theftSum: theftSum,
                    propertyTypeId: faker.helpers.arrayElement(propertyTypes)?.id,
                    roofMaterialId: faker.helpers.arrayElement(roofMaterials)?.id,
                    totalSquareMeters: faker.number.int({ min: 60, max: 450 }),
                    builtSquareMeters: faker.number.int({ min: 50, max: 380 }),
                }];
            } else if (riskType === 'medical') {
                if (allRealPersons && allRealPersons.length > 0) {
                    const randomPerson: any = faker.helpers.arrayElement(allRealPersons);
                    dependents = [{
                        realPersonId: randomPerson.id,
                        relationTypeId: faker.helpers.arrayElement(relationTypes)?.id,
                        deductible: faker.number.int({ min: 100, max: 800 }),
                        status: true,
                    }];
                }
            } else if (riskType === 'life') {
                if (allRealPersons && allRealPersons.length > 0) {
                    const randomPerson: any = faker.helpers.arrayElement(allRealPersons);
                    beneficiaries = [{
                        realPersonId: randomPerson.id,
                        relationTypeId: faker.helpers.arrayElement(relationTypes)?.id,
                        percentage: 100,
                    }];
                }
            }

            try {
                const insurerId = planObj.product.insurerId || planObj.product.insurer?.id || branch.insurerId;
                const selectedGroup = Math.random() < 0.3 ? faker.helpers.arrayElement(accountGroups) : undefined;
                const selectedReferrer = Math.random() < 0.2 ? faker.helpers.arrayElement(clients) : undefined;
                const referrerName = selectedReferrer ? undefined : (Math.random() < 0.15 ? `${faker.person.firstName()} ${faker.person.lastName()}` : undefined);

                const createdPolicy = await this.policyService.create({
                    policyNumber: `POL-${issuedDate.getFullYear()}-${faker.string.alphanumeric(8).toUpperCase()}`,
                    businessType: businessType,
                    previousPolicyId: previous?.id,
                    policyStatusId: selectedStatus.id,
                    policyCategoryId: selectedCategory.id,
                    clientId: client.id,
                    agentId: agent.id,
                    insurerId: insurerId,
                    planId: planObj.id,
                    groupId: selectedGroup?.id,
                    referrerId: selectedReferrer?.id,
                    referrerName: referrerName,
                    issuedDate: issuedDate.toISOString(),
                    validityStart: validityStart.toISOString(),
                    validityEnd: validityEnd.toISOString(),
                    renewalDate: renewalDate.toISOString(),
                    currency: currency,
                    sumInsured: calculatedSumInsured,
                    netPremium: netPremium,
                    taxAmount: taxAmount,
                    totalPremium: totalPremium,
                    commissionPercentage: commissionPercentage,
                    paymentFrequency: paymentFrequency,
                    paymentMethod: faker.helpers.arrayElement(['CREDIT_CARD', 'BANK_TRANSFER', 'DIRECT_DEBIT', 'CASH']),
                    numberOfInstallments: numInstallments,
                    vehicles,
                    properties,
                    dependents,
                    beneficiaries,
                    installments,
                    // Coberturas adicionales tomadas del catálogo del producto
                    // de esta póliza, enlazadas por riderId. El nombre viaja
                    // igual porque queda desnormalizado como histórico.
                    additionalCoverages: faker.helpers
                        .arrayElements(
                            riders.filter(r => r.product?.id === planObj.product?.id),
                            faker.number.int({ min: 0, max: 2 }),
                        )
                        .map(r => ({
                            riderId: r.id,
                            coverageName: r.name,
                            insuredValue: Number(r.defaultPrice) || 0,
                        })),
                } as any);

                if (createdPolicy && Math.random() < 0.15) {
                    try {
                        const endorsementRepo = this.dataSource.getRepository('PolicyEndorsement');
                        await endorsementRepo.save({
                            endorsementNumber: `END-${faker.string.numeric(6)}`,
                            policy: { id: createdPolicy.id },
                            endorsementType: faker.helpers.arrayElement(['MODIFICATION', 'INCLUSION', 'EXCLUSION', 'RENEWAL']),
                            description: 'Endoso de actualización de condiciones generales y ajuste de prima.',
                            effectiveDate: new Date(),
                            premiumImpact: faker.number.int({ min: 50, max: 300 }),
                        });
                    } catch (e) { this.contarFallo('polizas (hijos)', e); }
                }
                createdPolicies++;
                if (selectedStatus === renewedStatus && renewedStatus !== expiredStatus) {
                    pendingSuccessor.push({ id: createdPolicy.id, client, agent, planObj, validityEnd });
                }
                createdPolicyEntities.push({ policy: createdPolicy, client, agent, insurerId, branch, totalPremium, commissionPercentage, issuedDate, installments });

                if (createdPolicies % 100 === 0 || createdPolicies === NUM_POLICIES) {
                    this.logger.log(`  📊 Progreso: [${createdPolicies}/${NUM_POLICIES}] pólizas generadas exitosamente...`);
                }
            } catch (err) { this.contarFallo('polizas', err); }
        }

        // Sin sucesora no están renovadas: vencieron.
        for (const { id } of pendingSuccessor) {
            await this.dataSource.getRepository('Policy').update(id, { policyStatus: { id: expiredStatus.id } });
        }

        this.logger.log(`>> TOTAL PROCESADO: Se crearon ${createdPolicies} pólizas ultra-realistas.`);

        // --- 8. SEEDING MODULOS UNIFICADOS DERIVADOS DE POLIZAS Y SISTEMA ---
        this.logger.log('💥 [8/8] Generando datos de Comisiones, Siniestros, Caja, CRM/Leads, Cotizaciones e Incentivos...');
        
        // 8.1 Comisiones
        for (const item of createdPolicyEntities) {
            try {
                // Una póliza con emisión futura todavía no puede tener la comisión paga.
                const estadoComision = item.issuedDate.getTime() > Date.now()
                    ? 'PENDING'
                    : faker.helpers.arrayElement(['PENDING', 'PAID', 'PAID', 'CANCELLED']);
                await this.commissionsService.create({
                    policyId: item.policy.id,
                    agentId: item.agent.id,
                    insurerId: item.insurerId,
                    // Regla de cálculo: la comisión sale de la prima cruzada con
                    // el contrato del agente (mapa §3.5).
                    contractId: contractIds.get(`${item.agent.id}:${item.insurerId}`),
                    premiumAmount: item.totalPremium,
                    percentage: item.commissionPercentage,
                    status: estadoComision,
                    dueDate: item.issuedDate,
                    // Una comisión cobrada tiene que tener fecha de pago: sin
                    // esto quedaban 479 comisiones "pagadas" con el campo vacío.
                    paymentDate: estadoComision === 'PAID'
                        ? faker.date.between({ from: item.issuedDate, to: new Date() })
                        : undefined,
                });
            } catch (e) { this.contarFallo('comisiones', e); }
        }

        // 8.1b Liquidaciones de Comisiones (Settlements)
        try {
            this.logger.log('💰 Generando Liquidaciones de Comisiones (Settlements)...');
            const settlementRepo = this.dataSource.getRepository('CommissionSettlement');
            const commRepo = this.dataSource.getRepository('Commission');
            const allComms = await commRepo.find();
            // Una liquidación es de un agente con una aseguradora: se agrupan sus
            // comisiones y se liquidan los ocho grupos más grandes.
            const groups = new Map<string, any[]>();
            for (const c of allComms.filter((c: any) => c.status !== 'CANCELLED')) {
                const key = `${c.agentId}:${c.insurerId}`;
                groups.set(key, [...(groups.get(key) ?? []), c]);
            }
            const toSettle = [...groups.values()].sort((x, y) => y.length - x.length).slice(0, 8);
            for (const [s, group] of toSettle.entries()) {
                const subset = group.slice(0, 10);
                const totalAmount = subset.reduce((acc, c: any) => acc + Number(c.commissionAmount || 0), 0);
                const settlement = await settlementRepo.save({
                    settlementNumber: `LIQ-2026-${100 + s}`,
                    settlementDate: new Date(),
                    insurerId: subset[0].insurerId,
                    agentId: subset[0].agentId,
                    totalAmount,
                    status: faker.helpers.arrayElement(['DRAFT', 'APPROVED', 'PAID']),
                    notes: `Liquidación mensual de comisiones correspondiente a pólizas emitidas.`,
                });
                for (const c of subset) {
                    // Al liquidarse queda pagada, así que lleva la fecha
                    // de la liquidación como fecha de pago.
                    await commRepo.update(c.id, {
                        settlementId: settlement.id,
                        status: 'SETTLED',
                        paymentDate: settlement.settlementDate,
                    });
                }
            }
        } catch (e) { this.contarFallo('liquidaciones', e); }

        // 8.2 Siniestros (en ~15% de las pólizas)
        const claimSample = faker.helpers.arrayElements(
            // Sólo pólizas emitidas hace más de 10 días: el siniestro tiene que haber ocurrido.
            createdPolicyEntities.filter(i => i.issuedDate.getTime() < Date.now() - 10 * 86400000),
            Math.floor(createdPolicyEntities.length * 0.15),
        );
        for (const item of claimSample) {
            try {
                const incDate = faker.date.between({
                    from: new Date(item.issuedDate.getTime() + 5 * 86400000),
                    to: new Date(Math.min(item.issuedDate.getTime() + 120 * 86400000, Date.now() - 2 * 86400000)),
                });
                const amountClaimed = faker.number.int({ min: 500, max: 15000 });
                const approved = faker.helpers.arrayElement([0, Math.round(amountClaimed * 0.8), amountClaimed]);

                // Bien afectado: el vehículo o inmueble asegurado de la póliza,
                // o el centinela GLOBAL si la póliza no tiene bienes cargados.
                const bienes = [
                    ...(item.policy.insuredVehicles || []),
                    ...(item.policy.insuredProperties || []),
                ];
                const insuredRiskId = bienes.length
                    ? faker.helpers.arrayElement(bienes).id
                    : 'GLOBAL';

                await this.claimsService.create({
                    policyId: item.policy.id,
                    policyNumber: item.policy.policyNumber,
                    clientId: item.client.id,
                    // El reclamante suele ser el titular, pero a veces es un tercero.
                    reclamanteId: faker.datatype.boolean(0.8)
                        ? item.client.id
                        : faker.helpers.arrayElement(clients).id,
                    insurerId: item.insurerId,
                    branchId: item.branch.id,
                    insuredRiskId,
                    claimType: faker.helpers.arrayElement([
                        'Colisión', 'Robo total', 'Robo parcial', 'Incendio',
                        'Daños por granizo', 'Responsabilidad civil', 'Asistencia médica',
                    ]),
                    companyClaimNumber: `CIA-${faker.number.int({ min: 100000, max: 999999 })}`,
                    incidentDate: incDate,
                    claimDate: new Date(incDate.getTime() + 86400000 * 2),
                    amountClaimed,
                    amountApproved: approved,
                    status: faker.helpers.arrayElement(['IN_PROGRESS', 'IN_PROGRESS', 'COMPLETED', 'SETTLED', 'COMPLETED']),
                    description: faker.helpers.arrayElement([
                        'Choque leve en semáforo con daños menores en paragolpes',
                        'Rotura de parabrisas y luneta por granizo intenso',
                        'Filtración de agua en cañería principal del piso superior',
                        'Robo parcial de neumático de auxilio y llanta',
                        'Asistencia médica por urgencia en guardia en clínica privada',
                        'Incendio parcial en tablero eléctrico comercial',
                    ]),
                });
            } catch (e) { this.contarFallo('siniestros', e); }
        }

        // 8.3 Movimientos de Caja (Ingresos por cuotas cobradas + Egresos operativos)
        for (const item of createdPolicyEntities) {
            for (const inst of item.installments || []) {
                if (inst.status === 'PAID') {
                    try {
                        await this.cashFlowService.create({
                            type: 'INCOME',
                            concept: `Cobranza Cuota #${inst.installmentNumber} Póliza ${item.policy.policyNumber}`,
                            amount: inst.amount,
                            category: 'COBRANZAS',
                            paymentMethod: faker.helpers.arrayElement(['CREDIT_CARD', 'BANK_TRANSFER', 'CASH', 'DIRECT_DEBIT']),
                            referenceNumber: `REC-${faker.number.int({ min: 10000, max: 99999 })}`,
                            movementDate: new Date(inst.paymentDate || inst.dueDate),
                            agentId: item.agent.id,
                            agencyId: item.agent.agencyId,
                            insurerId: item.insurerId,
                            policyId: item.policy.id,
                        });
                    } catch (e) { this.contarFallo('caja: cobranzas', e); }
                }
            }
        }

        // Registrar egresos operativos reales de caja
        const expenseCategories = ['ALQUILER', 'SERVICIOS', 'HONORARIOS', 'SISTEMAS', 'EQUIPAMIENTO', 'COMISIONES'];
        const expenseConcepts = [
            'Pago alquiler oficina central',
            'Servicios de internet y telefonía corporativa',
            'Honorarios contables y legales',
            'Licencias de software y servidores cloud',
            'Compra de insumos de oficina y computación',
            'Pago de comisiones extraordinarias a productores',
        ];
        for (let ex = 0; ex < 30; ex++) {
            try {
                const exCategory = faker.helpers.arrayElement(expenseCategories);
                const exConcept = faker.helpers.arrayElement(expenseConcepts);
                const exAgent = faker.helpers.arrayElement(agents);
                const exInsurer = faker.helpers.arrayElement(insurers);
                await this.cashFlowService.create({
                    type: 'EXPENSE',
                    concept: `${exConcept} (${ex + 1})`,
                    amount: faker.number.int({ min: 300, max: 4500 }),
                    category: exCategory,
                    paymentMethod: faker.helpers.arrayElement(['BANK_TRANSFER', 'CREDIT_CARD', 'CASH']),
                    referenceNumber: `EGR-${faker.number.int({ min: 10000, max: 99999 })}`,
                    movementDate: faker.date.recent({ days: 90 }),
                    agentId: exAgent.id,
                    agencyId: exAgent.agencyId,
                    insurerId: exInsurer.id,
                });
            } catch (e) { this.contarFallo('caja: egresos', e); }
        }

        // 8.3b Egresos por liquidación de comisiones.
        // Cierra la relación "Comisiones -> Caja" del mapa (§5): al liquidarse
        // al agente, la liquidación impacta como movimiento de caja.
        try {
            const settlementRepo = this.dataSource.getRepository('CommissionSettlement');
            const settlements = await settlementRepo.find();
            for (const st of settlements as any[]) {
                try {
                    await this.cashFlowService.create({
                        type: 'EXPENSE',
                        concept: `Liquidación de comisiones ${st.settlementNumber}`,
                        amount: Number(st.totalAmount || 0),
                        category: 'LIQUIDACION',
                        paymentMethod: 'BANK_TRANSFER',
                        referenceNumber: st.settlementNumber,
                        movementDate: st.settlementDate,
                        agentId: st.agentId,
                        insurerId: st.insurerId,
                        settlementId: st.id,
                    });
                } catch (e) { this.contarFallo('caja: liquidaciones', e); }
            }
        } catch (e) { this.contarFallo('caja: liquidaciones', e); }

        // 8.4 CRM / Leads
        for (let s = 0; s < 50; s++) {
            const client = faker.helpers.arrayElement(clients);
            const agent = faker.helpers.arrayElement(agents);
            const branch = faker.helpers.arrayElement(branches);
            try {
                // Columnas del listado de CRM segun el mapa §3.7: Prospecto,
                // Pais/Provincia, Agente, Estado, Telefono, Email, Fuente y
                // Fecha de Contacto.
                const ciudad = faker.helpers.arrayElement(cities) as any;
                const contactDate = faker.date.recent({ days: 60 });
                const stage = faker.helpers.arrayElement(['PROSPECT', 'CONTACTED', 'PROPOSAL_SENT', 'CLOSED_WON', 'CLOSED_LOST']);

                await this.salesService.create({
                    clientId: client.id,
                    agentId: agent.id,
                    branchId: branch.id,
                    countryId: ciudad?.state?.country?.id,
                    stateId: ciudad?.state?.id,
                    contactDate,
                    // Sólo las oportunidades cerradas tienen fecha de cierre.
                    closingDate: stage.startsWith('CLOSED')
                        ? faker.date.between({ from: contactDate, to: new Date() })
                        : undefined,
                    phone: faker.phone.number(),
                    email: faker.internet.email().toLowerCase(),
                    estimatedValue: faker.number.int({ min: 500, max: 8000 }),
                    stage,
                    probability: faker.number.int({ min: 10, max: 90 }),
                    source: faker.helpers.arrayElement(['Web Form', 'Referido', 'Google Ads', 'Redes Sociales', 'Directo']),
                });
            } catch (e) { this.contarFallo('crm/leads', e); }
        }

        // 8.5 Cotizaciones
        for (let q = 0; q < 40; q++) {
            const client = faker.helpers.arrayElement(clients);
            // Ramo y aseguradora salen del producto, si no la cotización es imposible.
            const product = faker.helpers.arrayElement(products);
            const branch = product.branch;
            try {
                const valid = new Date();
                valid.setDate(valid.getDate() + 30);
                await this.quotationsService.create({
                    clientId: client.id,
                    insurerId: branch.insurerId,
                    branchId: branch.id,
                    productId: product.id,
                    estimatedPremium: faker.number.int({ min: 600, max: 4500 }),
                    validUntil: valid,
                    status: faker.helpers.arrayElement(['DRAFT', 'SENT', 'ACCEPTED', 'REJECTED']),
                });
            } catch (e) { this.contarFallo('cotizaciones', e); }
        }

        // 8.6 Incentivos
        for (let inc = 0; inc < 12; inc++) {
            const agent = faker.helpers.arrayElement(agents);
            try {
                const start = new Date();
                const end = new Date();
                end.setMonth(end.getMonth() + 3);
                await this.incentivesService.create({
                    title: `Bono Trimestral Ventas Automotores & Vida ${inc + 1}`,
                    description: 'Premio por superar el objetivo de primas emitidas en el ramo automotor y vida.',
                    agentId: agent.id,
                    targetAmount: 50000,
                    currentAmount: faker.number.int({ min: 10000, max: 65000 }),
                    rewardAmount: 2500,
                    startDate: start,
                    endDate: end,
                    status: faker.helpers.arrayElement(['ACTIVE', 'COMPLETED', 'EXPIRED']),
                });
            } catch (e) { this.contarFallo('incentivos', e); }
        }

        // 8.7 System Settings
        const settingsToSeed = [
            { key: 'SYSTEM_NAME', value: 'AdminSEG Policy Platform', category: 'GENERAL', description: 'Nombre oficial de la plataforma' },
            { key: 'DEFAULT_CURRENCY', value: 'USD', category: 'FINANCIAL', description: 'Moneda base del sistema' },
            { key: 'SUPPORT_EMAIL', value: 'soporte@adminseg.net', category: 'GENERAL', description: 'Email de soporte técnico' },
            { key: 'COMPANY_NAME', value: 'AdminSEG Broker de Seguros S.A.', category: 'GENERAL', description: 'Razón social del broker' },
            { key: 'DEFAULT_LANGUAGE', value: 'es', category: 'GENERAL', description: 'Idioma predeterminado del portal' },
            { key: 'TAX_ID', value: '30-71234567-8', category: 'FINANCIAL', description: 'Identificación fiscal de la empresa' },
            { key: 'SMTP_HOST', value: 'mail.adminseg.net', category: 'SYSTEM', description: 'Servidor de correo saliente' },
            { key: 'MAX_UPLOAD_SIZE_MB', value: '25', category: 'SYSTEM', description: 'Límite de tamaño para pólizas en PDF' },
            { key: 'AUTO_RENEWAL_DAYS', value: '30', category: 'WORKFLOW', description: 'Días previos para alerta de renovación' },
            { key: 'INVOICE_FOOTER', value: 'Gracias por confiar en AdminSEG Seguros.', category: 'FINANCIAL', description: 'Pie de página en reportes' },
        ];
        for (const setItem of settingsToSeed) {
            try {
                await this.settingService.create(setItem);
            } catch (e) { this.contarFallo('settings', e); }
        }

        this.logger.log('═══════════════════════════════════════════════════════════════');
        this.reportarFallos();
        this.logger.log('  ✅ SUPER SEEDER COMPLETADO');
        this.logger.log('═══════════════════════════════════════════════════════════════');
    }

    private async cleanExistingData(): Promise<void> {
        this.logger.log('🧹 Limpiando datos previo generados de todos los módulos...');
        try {
            await this.dataSource.query(`
                TRUNCATE TABLE 
                    claims,
                    commissions,
                    commission_settlements,
                    cash_flows,
                    sales,
                    quotations,
                    incentives,
                    system_settings,
                    policy_installments,
                    policy_insured_vehicles,
                    policy_insured_properties,
                    policy_dependents,
                    policy_beneficiaries,
                    policy_additional_coverages,
                    policy_endorsements,
                    policies,
                    plans,
                    riders,
                    products,
                    branches,
                    contract_levels,
                    agent_contracts,
                    agents,
                    agencies,
                    account_groups,
                    clients,
                    insurers,
                    real_people,
                    legal_people,
                    address,
                    email,
                    phone_number,
                    identification,
                    people
                RESTART IDENTITY CASCADE;
            `);
            this.logger.log('✨ Limpieza de datos previos completada exitosamente.');
        } catch (err) {
            this.logger.warn(`Advertencia durante TRUNCATE CASCADE: ${err.message}. Intentando borrado individual por tabla...`);
            const tablesToClean = [
                'claims',
                'commissions',
                'commission_settlements',
                'cash_flows',
                'sales',
                'quotations',
                'incentives',
                'system_settings',
                'policy_installments',
                'policy_insured_vehicles',
                'policy_insured_properties',
                'policy_dependents',
                'policy_beneficiaries',
                'policy_additional_coverages',
                'policy_endorsements',
                'policies',
                'plans',
                'riders',
                'products',
                'branches',
                'contract_levels',
                'agent_contracts',
                'agents',
                'agencies',
                'account_groups',
                'clients',
                'insurers',
                'real_people',
                'legal_people',
                'address',
                'email',
                'phone_number',
                'identification',
                'people',
            ];
            for (const table of tablesToClean) {
                try {
                    await this.dataSource.query(`DELETE FROM "${table}";`);
                } catch { }
            }
        }
    }
}
