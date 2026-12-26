import {
  Body, Controller, Delete, Get, Header, Param, ParseUUIDPipe, Patch, Post, Query, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AttachmentsService, MAX_FILE_BYTES } from './attachments.service';
import { CreateAttachmentDto } from './dto/attachment.dto';
import { CreateNoteDto } from './dto/note.dto';
import { CreateTaskDto, FindTasksDto, UpdateTaskDto } from './dto/task.dto';
import { NotesService } from './notes.service';
import { RecordRefDto } from './record-type';
import { TasksService } from './tasks.service';

@Controller('notes')
export class NotesController {
  constructor(private readonly notes: NotesService) {}

  @Get()
  findAll(@Query() record: RecordRefDto) {
    return this.notes.findAll(record);
  }

  @Post()
  create(@Body() dto: CreateNoteDto) {
    return this.notes.create(dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.notes.remove(id);
  }
}

@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  findAll(@Query() query: FindTasksDto) {
    return this.tasks.findAll(query);
  }

  @Get('assignees')
  findAssignees() {
    return this.tasks.findAssignees();
  }

  @Post()
  create(@Body() dto: CreateTaskDto) {
    return this.tasks.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTaskDto) {
    return this.tasks.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.tasks.remove(id);
  }
}

@Controller('attachments')
export class AttachmentsController {
  constructor(private readonly attachments: AttachmentsService) {}

  @Get()
  findAll(@Query() record: RecordRefDto) {
    return this.attachments.findAll(record);
  }

  @Post()
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_FILE_BYTES } }))
  create(@Body() dto: CreateAttachmentDto, @UploadedFile() file?: Express.Multer.File) {
    return this.attachments.create(dto, file);
  }

  @Get(':id/file')
  @Header('X-Content-Type-Options', 'nosniff')
  download(@Param('id', ParseUUIDPipe) id: string) {
    return this.attachments.download(id);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.attachments.remove(id);
  }
}
