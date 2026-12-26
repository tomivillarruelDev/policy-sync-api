import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateNoteDto } from './dto/note.dto';
import { Note } from './entities/note.entity';
import { RecordAccessService } from './record-access.service';
import { RecordRefDto } from './record-type';

@Injectable()
export class NotesService {
  constructor(
    @InjectRepository(Note) private readonly notes: Repository<Note>,
    private readonly access: RecordAccessService,
  ) {}

  async findAll({ recordType, recordId }: RecordRefDto) {
    await this.access.labelOf(recordType, recordId);
    const notes = await this.notes.find({
      where: { recordType, recordId, ...(this.access.isAgent && { officeOnly: false }) },
      order: { audit: { createdAt: 'DESC' }, id: 'ASC' },
    });
    return notes.map(note => this.toDto(note));
  }

  async create(dto: CreateNoteDto) {
    await this.access.labelOf(dto.recordType, dto.recordId);
    const officeOnly = !this.access.isAgent && !!dto.officeOnly;
    return this.toDto(await this.notes.save(this.notes.create({ ...dto, officeOnly })));
  }

  async remove(id: string): Promise<void> {
    const note = await this.notes.findOneBy({ id });
    if (!note) throw new NotFoundException(`Note with id ${id} not found`);
    this.access.assertAuthor(note.audit.createdBy);
    await this.notes.softDelete(id);
  }

  private toDto({ audit, ...note }: Note) {
    return { ...note, createdAt: audit.createdAt, createdById: audit.createdBy, createdByName: audit.createdByName };
  }
}
