import { Type } from 'class-transformer';
import { ArrayNotEmpty, IsArray, ValidateNested } from 'class-validator';
import { CreateSettingDto } from './create-setting.dto';

/** Guardado en lote de la pantalla de Opciones: crea o actualiza por `key`. */
export class SaveSettingsDto {
    @IsArray()
    @ArrayNotEmpty()
    @ValidateNested({ each: true })
    @Type(() => CreateSettingDto)
    settings: CreateSettingDto[];
}
