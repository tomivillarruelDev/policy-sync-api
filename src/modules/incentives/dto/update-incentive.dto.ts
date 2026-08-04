import { PartialType } from '@nestjs/mapped-types';
import { CreateIncentiveDto } from './create-incentive.dto';

export class UpdateIncentiveDto extends PartialType(CreateIncentiveDto) {}
