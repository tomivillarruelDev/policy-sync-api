import { Expose } from 'class-transformer';

export class SettingDto {
    @Expose()
    id: string;

    @Expose()
    key: string;

    @Expose()
    value: string;

    @Expose()
    category: string;

    @Expose()
    description: string;
}
