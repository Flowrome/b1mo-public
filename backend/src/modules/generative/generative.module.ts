import { Module } from '@nestjs/common';
import { RouterController } from './controllers/router/router.controller';
import { OllamaModule } from '../ollama/ollama.module';
import { ToolsService } from './services/tools/tools.service';
import { PrismaService } from 'src/services/prisma/prisma.service';
import { FileReaderService } from 'src/services/file-reader/file-reader.service';
import { HttpModule } from '@nestjs/axios';

@Module({
  imports: [OllamaModule, HttpModule],
  controllers: [RouterController],
  providers: [ToolsService, PrismaService, FileReaderService],
})
export class GenerativeModule {}
