import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, Repository } from 'typeorm';
import { User } from 'src/auth/entities/user.entity';
import { CreateTaskDto, FindTasksDto, UpdateTaskDto } from './dto/task.dto';
import { Task } from './entities/task.entity';
import { RecordAccessService } from './record-access.service';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task) private readonly tasks: Repository<Task>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly access: RecordAccessService,
  ) {}

  async findAll({ recordType, recordId }: FindTasksDto) {
    const tasks = await this.tasks.find({
      where: this.visible(recordType ? { recordType, recordId } : {}),
      relations: ['assignedTo'],
      order: { dueDate: 'ASC', audit: { createdAt: 'ASC' }, id: 'ASC' },
    });
    return tasks.map(task => this.toDto(task));
  }

  /** A quién se le puede asignar. Un agente, sólo a sí mismo. */
  async findAssignees() {
    const users = await this.users.find({
      where: { isActive: true, ...(this.access.isAgent && { id: this.access.user.id }) },
      order: { fullName: 'ASC' },
    });
    return users.map(({ id, fullName, email }) => ({ id, name: fullName || email }));
  }

  async create({ recordType, recordId, assignedToId, ...data }: CreateTaskDto) {
    const recordLabel = recordType ? await this.access.labelOf(recordType, recordId!) : null;
    const task = await this.tasks.save(this.tasks.create({
      ...data,
      recordType: recordType ?? null,
      recordId: recordType ? recordId : null,
      recordLabel,
      assignedToId: await this.assignee(assignedToId),
      completedAt: data.status === 'COMPLETED' ? new Date() : null,
    }));
    return this.findOne(task.id);
  }

  async update(id: string, { assignedToId, ...data }: UpdateTaskDto) {
    const task = await this.getVisible(id);
    for (const key of Object.keys(data)) if (data[key] === undefined) delete data[key];
    if (data.status && data.status !== task.status) task.completedAt = data.status === 'COMPLETED' ? new Date() : null;
    Object.assign(task, data);
    if (assignedToId && !this.access.isAgent) {
      task.assignedToId = await this.assignee(assignedToId);
      // La relación cargada pisaría al id.
      delete (task as Partial<Task>).assignedTo;
    }
    await this.tasks.save(task);
    return this.findOne(id);
  }

  async remove(id: string): Promise<void> {
    this.access.assertAuthor((await this.getVisible(id)).audit.createdBy);
    await this.tasks.softDelete(id);
  }

  /** Un agente ve las que tiene asignadas o creó. */
  private visible(where: FindOptionsWhere<Task>): FindOptionsWhere<Task> | FindOptionsWhere<Task>[] {
    if (!this.access.isAgent) return where;
    const { id } = this.access.user;
    return [{ ...where, assignedToId: id }, { ...where, audit: { createdBy: id } }];
  }

  private async getVisible(id: string): Promise<Task> {
    const task = await this.tasks.findOne({ where: this.visible({ id }), relations: ['assignedTo'] });
    if (!task) throw new NotFoundException(`Task with id ${id} not found`);
    return task;
  }

  private async findOne(id: string) {
    return this.toDto(await this.getVisible(id));
  }

  private async assignee(id?: string): Promise<string> {
    if (!id || this.access.isAgent) return this.access.user.id;
    if (!(await this.users.existsBy({ id, isActive: true }))) throw new BadRequestException('ASSIGNEE_NOT_AVAILABLE');
    return id;
  }

  private toDto({ audit, assignedTo, ...task }: Task) {
    return {
      ...task,
      assignedToName: assignedTo.fullName || assignedTo.email,
      createdAt: audit.createdAt,
      createdById: audit.createdBy,
      createdByName: audit.createdByName,
    };
  }
}
