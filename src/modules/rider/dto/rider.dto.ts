import { Expose } from 'class-transformer';

export class RiderDto {
    @Expose()
    id: string;

    @Expose()
    code: string;

    @Expose()
    name: string;

    @Expose()
    description: string;

    @Expose()
    defaultPrice: number;

    @Expose()
    isActive: boolean;

    @Expose()
    productId: string;

    @Expose()
    productName: string; // Flattened property
}
