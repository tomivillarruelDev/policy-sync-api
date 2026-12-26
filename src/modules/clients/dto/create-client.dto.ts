import { IsBoolean, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
import { Transform } from 'class-transformer';
import { Trim } from '../../../common/transformers/text.transformers';
import { CreateRealPersonDto } from '../../person/dto/create-real-person.dto';

const isCompany = (dto: CreateClientDto) => dto.personType === 'LEGAL';

/** Un cliente es una persona (por defecto) o una empresa. */
export class CreateClientDto extends CreateRealPersonDto {
    @IsOptional()
    @IsIn(['REAL', 'LEGAL'])
    personType?: 'REAL' | 'LEGAL';

    @ValidateIf(dto => !isCompany(dto))
    declare firstName: string;

    @ValidateIf(dto => !isCompany(dto))
    declare lastName: string;

    @ValidateIf(isCompany)
    @IsNotEmpty()
    @IsString()
    @MaxLength(100)
    @Transform(Trim)
    organizationName?: string;

    @IsOptional()
    @IsString()
    @MaxLength(100)
    @Transform(Trim)
    socialReason?: string | null;

    @IsBoolean()
    @IsOptional()
    isActive?: boolean;
}
