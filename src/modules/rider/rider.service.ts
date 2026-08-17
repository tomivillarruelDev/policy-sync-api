import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { plainToInstance } from 'class-transformer';

import { BaseService } from 'src/common/base/base.service';
import { generateAutoCode } from 'src/common/utils/code-generator.util';
import { handleDBErrors } from 'src/common/utils/typeorm-errors.util';
import { PaginationDto } from 'src/common/dtos/pagination.dto';
import { PaginatedResult } from 'src/common/interfaces/paginated-result.interface';

import { Rider } from './entities/rider.entity';
import { RiderDto } from './dto/rider.dto';
import { CreateRiderDto } from './dto/create-rider.dto';
import { UpdateRiderDto } from './dto/update-rider.dto';
import { Product } from '../product/entities/product.entity';

const RIDER_RELATIONS = ['product'];

@Injectable()
export class RiderService extends BaseService<Rider, RiderDto> {
  constructor(
    @InjectRepository(Rider)
    private readonly riderRepository: Repository<Rider>,
    private readonly dataSource: DataSource,
  ) {
    super(riderRepository);
  }

  async create(createRiderDto: CreateRiderDto): Promise<RiderDto> {
    const qr = this.dataSource.createQueryRunner();
    await qr.connect();
    await qr.startTransaction();

    let savedId: string;
    try {
      const riderRepo = qr.manager.getRepository(Rider);

      const code = createRiderDto.code?.trim() || generateAutoCode('RDR');
      const existingRider = await riderRepo.findOne({ where: { code } });

      if (existingRider)
        throw new BadRequestException(`Rider with code ${code} already exists`);

      const { productId, code: _ignoredCode, defaultPrice, ...riderData } = createRiderDto;

      const rider = riderRepo.create({
        ...riderData,
        code,
        defaultPrice: defaultPrice !== undefined ? Number(defaultPrice) : 0,
        ...(productId ? { product: { id: productId } as Product } : {}),
      } as Partial<Rider>);

      const savedRider = await riderRepo.save(rider);

      await qr.commitTransaction();
      savedId = savedRider.id;
    } catch (error) {
      await qr.rollbackTransaction();
      handleDBErrors(error);
    } finally {
      await qr.release();
    }
    // La lectura va fuera del try: si fallara después del commit, el catch
    // intentaría un rollback sobre una transacción ya cerrada y el cliente
    // recibiría un 500 por un rider que sí quedó creado.
    return this.findOne(savedId);
  }

  async findAll(): Promise<RiderDto[]> {
    const riders = await super.findAll({ relations: RIDER_RELATIONS });
    return riders.map((rider) => this.toDto(rider as unknown as Rider));
  }

  async findAllPaginated(paginationDto: PaginationDto): Promise<PaginatedResult<RiderDto>> {
    const result = await super.findAllPaginated(paginationDto, {
      relations: RIDER_RELATIONS,
    });
    return {
      ...result,
      data: result.data.map((rider) => this.toDto(rider as unknown as Rider)),
    };
  }

  async findOne(id: string): Promise<RiderDto> {
    const rider = await super.findOne(id, { relations: RIDER_RELATIONS });
    return this.toDto(rider as unknown as Rider);
  }

  async update(id: string, updateRiderDto: UpdateRiderDto): Promise<RiderDto> {
    const qr = this.dataSource.createQueryRunner();
    await qr.connect();
    await qr.startTransaction();

    try {
      const riderRepo = qr.manager.getRepository(Rider);
      const rider = await riderRepo.findOne({
        where: { id },
        relations: RIDER_RELATIONS,
      });

      if (!rider) throw new NotFoundException(`Rider with id ${id} not found`);

      const { productId, code: _ignoredCode, defaultPrice, ...toUpdate } = updateRiderDto;

      Object.keys(toUpdate).forEach(
        (key) => toUpdate[key] === undefined && delete toUpdate[key],
      );

      Object.assign(rider, toUpdate);

      if (defaultPrice !== undefined) {
        rider.defaultPrice = Number(defaultPrice);
      }

      if (productId) {
        const product = await qr.manager.getRepository(Product).findOne({ where: { id: productId } });
        if (!product) throw new NotFoundException(`Product with id ${productId} not found`);
        rider.product = product;
      }

      await riderRepo.save(rider);

      await qr.commitTransaction();
      return this.findOne(id);
    } catch (error) {
      await qr.rollbackTransaction();
      handleDBErrors(error);
    } finally {
      await qr.release();
    }
  }

  private toDto(rider: Rider): RiderDto {
    return plainToInstance(
      RiderDto,
      {
        ...rider,
        productId: rider.product?.id ?? null,
        productName: rider.product?.name ?? null,
      },
      { excludeExtraneousValues: true },
    );
  }
}
