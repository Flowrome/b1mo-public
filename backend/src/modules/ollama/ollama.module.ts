import { Module } from '@nestjs/common';
import { OllamaService } from 'src/modules/ollama/services/ollama/ollama.service';

@Module({
  providers: [OllamaService],
  exports: [OllamaService],
})
export class OllamaModule {}
