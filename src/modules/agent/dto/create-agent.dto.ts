import { IsString, IsOptional, IsNotEmpty, IsBoolean, IsUUID } from 'class-validator';
import { Transform } from 'class-transformer';
import { ToUpperCase } from '../../../common/transformers/text.transformers';
import { CreateRealPersonDto } from '../../person/dto/create-real-person.dto';

export class CreateAgentDto extends CreateRealPersonDto {
    @IsString()
    @IsNotEmpty()
    @Transform(ToUpperCase)
    agentCode: string;

    @IsString()
    @IsOptional()
    @Transform(ToUpperCase)
    licenseNumber?: string | null;

    @IsOptional()
    @IsUUID()
    agencyId?: string | null;

    @IsBoolean()
    @IsOptional()
    isActive?: boolean;
}
