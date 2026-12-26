import { BadRequestException, Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Role } from './access';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService implements OnModuleInit {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  /** Cuentas anteriores a los roles: la más antigua queda como administrador y el resto como administrativo. */
  async onModuleInit(): Promise<void> {
    await this.users.query(`UPDATE users SET roles = '{admin}' WHERE 'super-user' = ANY(roles)`);
    await this.users.query(`UPDATE users SET roles = '{staff}' WHERE NOT roles && '{admin,staff,agent}'::text[]`);
    await this.users.query(`
      UPDATE users SET roles = '{admin}'
      WHERE id = (SELECT id FROM users WHERE is_active AND deleted_at IS NULL AND NOT 'agent' = ANY(roles) ORDER BY created_at LIMIT 1)
        AND NOT EXISTS (SELECT 1 FROM users WHERE is_active AND deleted_at IS NULL AND 'admin' = ANY(roles))`);
  }

  async findAll() {
    const users = await this.users.find({
      relations: ['agent', 'agent.realPerson'],
      loadEagerRelations: false,
      order: { audit: { createdAt: 'DESC' } },
    });
    return users.map(user => this.toDto(user));
  }

  async findOne(id: string) {
    const user = await this.users.findOne({ where: { id }, relations: ['agent', 'agent.realPerson'], loadEagerRelations: false });
    if (!user) throw new NotFoundException(`User with id ${id} not found`);
    return this.toDto(user);
  }

  async create({ role, agentId, ...data }: CreateUserDto) {
    if (await this.users.exists({ where: { email: data.email }, withDeleted: true })) {
      throw new BadRequestException('EMAIL_ALREADY_EXISTS');
    }
    const user = await this.users.save(this.users.create({ ...data, isActive: true, ...this.access(role, agentId) }));
    return this.findOne(user.id);
  }

  async update(id: string, { role, agentId, password, ...data }: UpdateUserDto, currentUserId: string) {
    const user = await this.users.findOneBy({ id });
    if (!user) throw new NotFoundException(`User with id ${id} not found`);

    const newRole = role ?? (user.roles[0] as Role);
    // Así tampoco se puede dejar el sistema sin administrador.
    if (id === currentUserId && (data.isActive === false || newRole !== user.roles[0])) {
      throw new BadRequestException('CANNOT_CHANGE_OWN_ACCESS');
    }
    for (const key of Object.keys(data)) if (data[key] === undefined) delete data[key];
    Object.assign(user, data, this.access(newRole, agentId === undefined ? user.agentId : agentId));
    if (password) {
      user.password = password;
      user.passwordChangedAt = new Date();
    }
    await this.users.save(user);
    return this.findOne(id);
  }

  /** El agente enlazado sólo tiene sentido en ese rol, y ahí es obligatorio. */
  private access(role: Role, agentId?: string | null): Pick<User, 'roles' | 'agentId'> {
    if (role !== Role.AGENT) return { roles: [role], agentId: null };
    if (!agentId) throw new BadRequestException('AGENT_REQUIRED');
    return { roles: [role], agentId };
  }

  private toDto({ id, email, fullName, isActive, roles, agentId, agent, audit }: User) {
    const person = agent?.realPerson;
    return {
      id, email, fullName, isActive, role: roles[0], agentId,
      agentName: person ? `${person.firstName} ${person.lastName}`.trim() : null,
      createdAt: audit.createdAt,
    };
  }
}
