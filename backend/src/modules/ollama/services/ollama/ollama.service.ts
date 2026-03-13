import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChatResponse, EmbedResponse, Message, Ollama, Tool } from 'ollama';

@Injectable()
export class OllamaService implements OnModuleInit {
  private _ollama: Ollama;
  private _logger: Logger = new Logger(OllamaService.name, { timestamp: true });

  constructor(private readonly configService: ConfigService) {
    this._ollama = new Ollama({
      host: configService.getOrThrow('OLLAMA_HOST'),
      headers: {
        Authorization: 'Bearer ' + configService.get('OLLAMA_API_KEY', ''),
      },
    });
  }

  async onModuleInit() {
    this._logger.debug('Initializing models');
    const promises = [
      this._ollama.chat({
        model: this.configService.getOrThrow('OLLAMA_FUNCTION_CALLING_MODEL'),
        stream: false,
      }),
      this._ollama.chat({
        model: this.configService.getOrThrow('OLLAMA_SMALL_TASK_MODEL'),
        stream: false,
      }),
      this._ollama.chat({
        model: this.configService.getOrThrow('OLLAMA_GENERAL_MODEL'),
        stream: false,
      }),
      this._ollama.chat({
        model: this.configService.getOrThrow('OLLAMA_VL_MODEL'),
        stream: false,
      }),
      this._ollama.embed({
        model: this.configService.getOrThrow('OLLAMA_EMBEDDING_MODEL'),
        input: '',
      }),
    ];
    await Promise.all(promises);
    this._logger.log('Initialized models');
  }

  get ollama(): Ollama {
    return this._ollama;
  }

  chatGeneral(
    messages: string | Message[],
    think: boolean = true,
  ): Promise<ChatResponse> {
    return this._ollama.chat({
      model: this.configService.getOrThrow('OLLAMA_GENERAL_MODEL'),
      messages:
        typeof messages === 'string'
          ? [{ content: messages, role: 'user' }]
          : messages,
      stream: false,
      think,
    });
  }

  chatSmallTask(
    messages: string | Message[],
    think: boolean = true,
  ): Promise<ChatResponse> {
    return this._ollama.chat({
      model: this.configService.getOrThrow('OLLAMA_SMALL_TASK_MODEL'),
      messages:
        typeof messages === 'string'
          ? [{ content: messages, role: 'user' }]
          : messages,
      stream: false,
      think,
    });
  }

  chatTools(
    messages: string | Message[],
    tools?: Tool[],
    think: boolean = true,
  ): Promise<ChatResponse> {
    return this._ollama.chat({
      model: this.configService.getOrThrow('OLLAMA_FUNCTION_CALLING_MODEL'),
      messages:
        typeof messages === 'string'
          ? [{ content: messages, role: 'user' }]
          : messages,
      stream: false,
      tools,
      think,
    });
  }

  chatVision(
    messages: string | Message[],
    think: boolean = true,
  ): Promise<ChatResponse> {
    return this._ollama.chat({
      model: this.configService.getOrThrow('OLLAMA_VL_MODEL'),
      messages:
        typeof messages === 'string'
          ? [{ content: messages, role: 'user' }]
          : messages,
      stream: false,
      think,
    });
  }

  embedding(input: string | string[]): Promise<EmbedResponse> {
    return this._ollama.embed({
      model: this.configService.getOrThrow('OLLAMA_EMBEDDING_MODEL'),
      input: input,
    });
  }
}
