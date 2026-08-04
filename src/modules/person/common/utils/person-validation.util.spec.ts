import { Test, TestingModule } from '@nestjs/testing';
import { EntityManager, Repository, SelectQueryBuilder } from 'typeorm';
import { ConflictException } from '@nestjs/common';
import { validatePersonUniqueConstraints } from './person-validation.util';
import { Email } from '../../entities/email.entity';
import { Identification } from '../identification/entity/identification.entity';

describe('validatePersonUniqueConstraints', () => {
    let mockManager: Partial<EntityManager>;
    let mockEmailRepo: Partial<Repository<Email>>;
    let mockIdentRepo: Partial<Repository<Identification>>;

    beforeEach(() => {
        mockEmailRepo = {
            find: jest.fn(),
        };
        mockIdentRepo = {
            count: jest.fn(),
        };
        mockManager = {
            getRepository: jest.fn((entity) => {
                if (entity === Email) return mockEmailRepo as any;
                if (entity === Identification) return mockIdentRepo as any;
                return null;
            }),
        };
    });

    it('should pass if no emails or identifications provided', async () => {
        await validatePersonUniqueConstraints(mockManager as EntityManager, 'uuid-1', {});
        expect(mockManager.getRepository).not.toHaveBeenCalled();
    });

    it('should pass if emails are unique (not found in DB)', async () => {
        (mockEmailRepo.find as jest.Mock).mockResolvedValue([]);

        await validatePersonUniqueConstraints(mockManager as EntityManager, 'uuid-1', {
            emails: [{ account: 'new@test.com' }],
        });

        expect(mockEmailRepo.find).toHaveBeenCalled();
    });

    it('should pass if email exists but belongs to the SAME person', async () => {
        (mockEmailRepo.find as jest.Mock).mockResolvedValue([]);

        await validatePersonUniqueConstraints(mockManager as EntityManager, 'uuid-1', {
            emails: [{ account: 'my-email@test.com' }],
        });

        expect(mockEmailRepo.find).toHaveBeenCalled();
    });

    it('should throw ConflictException if email exists and belongs to ANOTHER person', async () => {
        (mockEmailRepo.find as jest.Mock).mockResolvedValue([
            { account: 'taken@test.com', person: { id: 'uuid-2' } } as Email,
        ]);

        await expect(
            validatePersonUniqueConstraints(mockManager as EntityManager, 'uuid-1', {
                emails: [{ account: 'taken@test.com' }],
            }),
        ).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException if identification exists for ANOTHER person', async () => {
        (mockIdentRepo.count as jest.Mock).mockResolvedValue(1);

        await expect(
            validatePersonUniqueConstraints(mockManager as EntityManager, 'uuid-1', {
                identifications: [{ value: '123', typeId: 'type-1' }],
            }),
        ).rejects.toThrow(ConflictException);
    });

    it('should pass if identification count is 0', async () => {
        (mockIdentRepo.count as jest.Mock).mockResolvedValue(0);

        await validatePersonUniqueConstraints(mockManager as EntityManager, 'uuid-1', {
            identifications: [{ value: '123', typeId: 'type-1' }],
        });

        expect(mockIdentRepo.count).toHaveBeenCalled();
    });
});
