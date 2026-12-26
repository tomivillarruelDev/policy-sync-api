import { BadRequestException, Injectable, NotFoundException, StreamableFile } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { createReadStream } from 'fs';
import { mkdir, rm, stat, writeFile } from 'fs/promises';
import { extname, join, resolve } from 'path';
import { Repository } from 'typeorm';
import { CreateAttachmentDto } from './dto/attachment.dto';
import { Attachment } from './entities/attachment.entity';
import { RecordAccessService } from './record-access.service';
import { RecordRefDto } from './record-type';

export const MAX_FILE_BYTES = 15 * 1024 * 1024;
const EXTENSIONS = ['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.heic', '.doc', '.docx', '.xls', '.xlsx', '.csv', '.txt', '.zip'];

/**
 * Archivos en el disco del servidor, en UPLOADS_DIR (por defecto `uploads/`).
 * Son documentos de clientes: esa carpeta va en los backups y no se publica;
 * sólo se bajan por la API, con sesión.
 */
@Injectable()
export class AttachmentsService {
  private readonly directory = resolve(process.env.UPLOADS_DIR || 'uploads');

  constructor(
    @InjectRepository(Attachment) private readonly attachments: Repository<Attachment>,
    private readonly access: RecordAccessService,
  ) {}

  async findAll({ recordType, recordId }: RecordRefDto) {
    await this.access.labelOf(recordType, recordId);
    const attachments = await this.attachments.find({
      where: { recordType, recordId, ...(this.access.isAgent && { officeOnly: false }) },
      order: { audit: { createdAt: 'DESC' }, id: 'ASC' },
    });
    return attachments.map(attachment => this.toDto(attachment));
  }

  async create({ recordType, recordId, officeOnly }: CreateAttachmentDto, file?: Express.Multer.File) {
    await this.access.labelOf(recordType, recordId);
    if (!file?.size) throw new BadRequestException('FILE_REQUIRED');
    // Multer entrega el nombre en latin1: sin esto se rompen los acentos.
    const fileName = Buffer.from(file.originalname, 'latin1').toString('utf8');
    if (!EXTENSIONS.includes(extname(fileName).toLowerCase())) throw new BadRequestException('FILE_TYPE_NOT_ALLOWED');

    const storageKey = randomUUID();
    await mkdir(this.directory, { recursive: true });
    await writeFile(this.pathOf(storageKey), file.buffer);
    try {
      const attachment = await this.attachments.save(this.attachments.create({
        recordType, recordId, fileName, size: file.size, storageKey, officeOnly: !this.access.isAgent && !!officeOnly,
      }));
      return this.toDto(attachment);
    } catch (error) {
      await rm(this.pathOf(storageKey), { force: true });
      throw error;
    }
  }

  async download(id: string): Promise<StreamableFile> {
    const { fileName, storageKey } = await this.getVisible(id);
    const path = this.pathOf(storageKey);
    if (!(await stat(path).catch(() => null))) throw new NotFoundException('FILE_NOT_FOUND');
    // Siempre como descarga: un archivo subido nunca se ejecuta en el navegador.
    return new StreamableFile(createReadStream(path), {
      type: 'application/octet-stream',
      disposition: `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    });
  }

  async remove(id: string): Promise<void> {
    const attachment = await this.getVisible(id);
    this.access.assertAuthor(attachment.audit.createdBy);
    await this.attachments.delete(id);
    await rm(this.pathOf(attachment.storageKey), { force: true });
  }

  private async getVisible(id: string): Promise<Attachment> {
    const attachment = await this.attachments.createQueryBuilder('attachment')
      .addSelect('attachment.storageKey')
      .where('attachment.id = :id', { id })
      .getOne();
    if (!attachment || (attachment.officeOnly && this.access.isAgent)) {
      throw new NotFoundException(`Attachment with id ${id} not found`);
    }
    await this.access.labelOf(attachment.recordType, attachment.recordId);
    return attachment;
  }

  private pathOf(storageKey: string): string {
    return join(this.directory, storageKey);
  }

  private toDto({ audit, storageKey: _storageKey, ...attachment }: Attachment) {
    return { ...attachment, createdAt: audit.createdAt, createdById: audit.createdBy, createdByName: audit.createdByName };
  }
}
