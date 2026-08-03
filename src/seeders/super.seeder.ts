import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { faker } from '@faker-js/faker';

import { InsurerService } from '../modules/insurer/insurer.service';
import { ProductService } from '../modules/product/product.service';
import { PlanService } from '../modules/plan/plan.service';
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

    constructor(
        private readonly insurerService: InsurerService,
        private readonly branchService: BranchService,
        private readonly productService: ProductService,
        private readonly planService: PlanService,
        private readonly realPersonService: RealPersonService,
        private readonly clientsService: ClientsService,
        private readonly agentService: AgentService,
        private readonly policyService: PolicyService,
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
        this.logger.log('  🚀 INICIANDO SUPER SEEDER ULTRA-REALISTA DE PÓLIZAS');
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
        const cities = await this.cityRepo.find({
            relations: ['state', 'state.country'],
            take: 20,
        });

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
                } catch (e) {
                    // Ignorar duplicados si los hay
                }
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
                } catch (e) { }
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
                } catch (e) { }
            }
        }

        // 5. AGENTES REALES
        this.logger.log(`🧑‍💼 [5/7] Generando ${NUM_AGENTS} Agentes de Seguros...`);
        const agents: any[] = [];
        for (let m = 0; m < NUM_AGENTS; m++) {
            const firstName = faker.helpers.arrayElement(SPANISH_FIRST_NAMES);
            const lastName = faker.helpers.arrayElement(SPANISH_LAST_NAMES);
            const agentCode = `AGT-${1000 + m}`;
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
            } as CreateAgentDto);
            agents.push(agent);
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
        const now = new Date();

        for (let p = 0; p < NUM_POLICIES; p++) {
            const client = faker.helpers.arrayElement(clients);
            const agent = faker.helpers.arrayElement(agents);
            const planObj = faker.helpers.arrayElement(plans);
            const branch = planObj.product.branch;
            const riskType = branch.riskType?.toString().toLowerCase() || 'other';

            // --- LÓGICA TEMPORAL Y DE ESTADO REALISTA ---
            // Generar fechas de emisión distribuidas en los últimos 3 años (hace 1000 días hasta hoy) o futuras
            const daysOffset = faker.number.int({ min: -900, max: 30 }); // -900 días atras a +30 futuro
            const issuedDate = new Date(now.getTime() + daysOffset * 86400000);
            const validityStart = new Date(issuedDate.getTime() + faker.number.int({ min: 0, max: 5 }) * 86400000);

            const durationMonths = faker.helpers.arrayElement([6, 12]);
            const validityEnd = new Date(validityStart);
            validityEnd.setMonth(validityEnd.getMonth() + durationMonths);

            const renewalDate = new Date(validityEnd);

            // Determinar estado adecuado según fechas
            let selectedStatus: any;
            let businessType = BusinessType.NEW_BUSINESS;

            if (validityEnd.getTime() < now.getTime()) {
                // Ya venció
                const statusRoll = Math.random();
                if (statusRoll < 0.75) {
                    selectedStatus = expiredStatus;
                } else {
                    selectedStatus = renewedStatus;
                    businessType = BusinessType.RENEWAL;
                }
            } else if (validityStart.getTime() <= now.getTime() && now.getTime() <= validityEnd.getTime()) {
                // Vigente actualmente
                const statusRoll = Math.random();
                if (statusRoll < 0.85) {
                    selectedStatus = activeStatus;
                } else if (statusRoll < 0.93) {
                    selectedStatus = cancelledStatus;
                } else {
                    selectedStatus = pendingStatus;
                }
                if (Math.random() < 0.3) {
                    businessType = BusinessType.RENEWAL;
                }
            } else {
                // Empieza en el futuro
                const statusRoll = Math.random();
                selectedStatus = statusRoll < 0.6 ? quotedStatus : pendingStatus;
            }

            // Categoría
            const categoryRoll = Math.random();
            let selectedCategory = individualCategory;
            if (categoryRoll > 0.90) {
                const groupCat = policyCategories.find((c: any) => c.slug === 'GROUP');
                if (groupCat) selectedCategory = groupCat;
            } else if (categoryRoll > 0.80) {
                const motherCat = policyCategories.find((c: any) => c.slug === 'CORPORATE_MOTHER');
                if (motherCat) selectedCategory = motherCat;
            }

            // Financials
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

            // Frecuencia de pago y cuotas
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

            // Objetos de Riesgo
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
                await this.policyService.create({
                    policyNumber: `POL-${issuedDate.getFullYear()}-${faker.string.alphanumeric(8).toUpperCase()}`,
                    businessType: businessType,
                    policyStatusId: selectedStatus.id,
                    policyCategoryId: selectedCategory.id,
                    clientId: client.id,
                    agentId: agent.id,
                    insurerId: planObj.product.insurerId || planObj.product.insurer?.id || branch.insurerId,
                    planId: planObj.id,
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
                });
                createdPolicies++;

                if (createdPolicies % 100 === 0 || createdPolicies === NUM_POLICIES) {
                    this.logger.log(`  📊 Progreso: [${createdPolicies}/${NUM_POLICIES}] pólizas generadas exitosamente...`);
                }
            } catch (err) {
                this.logger.error(`Error creando póliza ${p}: `, err.message);
            }
        }

        this.logger.log(`>> TOTAL PROCESADO: Se crearon ${createdPolicies} pólizas ultra-realistas.`);
        this.logger.log('═══════════════════════════════════════════════════════════════');
        this.logger.log('  ✅ SUPER SEEDER COMPLETADO CON ÉXITO');
        this.logger.log('═══════════════════════════════════════════════════════════════');
    }

    private async cleanExistingData(): Promise<void> {
        this.logger.log('🧹 Limpiando datos previo generados (Pólizas, Clientes, Agentes, Planes, Productos, Ramos, Aseguradoras y Personas)...');
        try {
            await this.dataSource.query(`
                TRUNCATE TABLE 
                    policy_installments,
                    policy_insured_vehicles,
                    policy_insured_properties,
                    policy_dependents,
                    policy_beneficiaries,
                    policy_additional_coverages,
                    policies,
                    plans,
                    products,
                    branches,
                    agents,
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
                'policy_installments',
                'policy_insured_vehicles',
                'policy_insured_properties',
                'policy_dependents',
                'policy_beneficiaries',
                'policy_additional_coverages',
                'policies',
                'plans',
                'products',
                'branches',
                'agents',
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
