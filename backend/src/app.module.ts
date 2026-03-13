import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { RouterModule, Routes } from '@nestjs/core';
import { GenerativeModule } from './modules/generative/generative.module';
import { OllamaModule } from './modules/ollama/ollama.module';
import { MulterModule } from '@nestjs/platform-express';
import { AppController } from './app.controller';
import { PrismaService } from './services/prisma/prisma.service';
import { HttpModule } from '@nestjs/axios';
import { FileReaderService } from './services/file-reader/file-reader.service';

const routes: Routes = [
  {
    path: '',
    children: [{ path: 'generative', module: GenerativeModule }],
  },
];

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    GenerativeModule,
    RouterModule.register(routes),
    OllamaModule,
    MulterModule,
    HttpModule,
  ],
  controllers: [AppController],
  providers: [PrismaService, FileReaderService],
})
export class AppModule {}
