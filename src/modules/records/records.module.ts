import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from 'src/auth/entities/user.entity';
import { AttachmentsService } from './attachments.service';
import { Attachment } from './entities/attachment.entity';
import { Note } from './entities/note.entity';
import { Task } from './entities/task.entity';
import { NotesService } from './notes.service';
import { RecordAccessService } from './record-access.service';
import { AttachmentsController, NotesController, TasksController } from './records.controller';
import { TasksService } from './tasks.service';

/** Lo que cuelga de una póliza, un cliente, un siniestro o una oportunidad. */
@Module({
  imports: [TypeOrmModule.forFeature([Note, Task, Attachment, User])],
  controllers: [NotesController, TasksController, AttachmentsController],
  providers: [RecordAccessService, NotesService, TasksService, AttachmentsService],
  exports: [RecordAccessService],
})
export class RecordsModule {}
