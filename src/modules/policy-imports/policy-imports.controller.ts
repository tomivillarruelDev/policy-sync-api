import {
  BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Post, StreamableFile, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { extname } from 'path';
import { RunImportDto } from './policy-import.dto';
import { PolicyImportsService } from './policy-imports.service';

const receiveFile = () => UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }));

function open(file?: Express.Multer.File): [string, Buffer] {
  if (!file?.size) throw new BadRequestException('FILE_REQUIRED');
  // Multer entrega el nombre en latin1.
  const name = Buffer.from(file.originalname, 'latin1').toString('utf8');
  if (!['.xlsx', '.csv'].includes(extname(name).toLowerCase())) throw new BadRequestException('IMPORT_FILE_TYPE');
  return [name, file.buffer];
}

@Controller('policy-imports')
export class PolicyImportsController {
  constructor(private readonly imports: PolicyImportsService) {}

  @Get()
  findAll() {
    return this.imports.findAll();
  }

  @Get('template')
  async template() {
    return new StreamableFile(await this.imports.template(), {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: 'attachment; filename="plantilla-polizas.xlsx"',
    });
  }

  @Get(':id/results')
  findResults(@Param('id', ParseUUIDPipe) id: string) {
    return this.imports.findResults(id);
  }

  @Post('preview')
  @receiveFile()
  preview(@UploadedFile() file?: Express.Multer.File) {
    return this.imports.preview(...open(file));
  }

  @Post()
  @receiveFile()
  run(@Body() dto: RunImportDto, @UploadedFile() file?: Express.Multer.File) {
    return this.imports.run(...open(file), dto);
  }
}
