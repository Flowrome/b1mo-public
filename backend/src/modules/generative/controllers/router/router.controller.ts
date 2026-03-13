import {
  Controller,
  Post,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  FunctionRequest,
  FunctionResponse,
} from 'src/models/generative.models';
import { OllamaService } from 'src/modules/ollama/services/ollama/ollama.service';
import { ApiKeyAuthGuard } from 'src/services/guards/api-key-auth/api-key-auth.guard';
import { ToolsService } from '../../services/tools/tools.service';
import { Message } from 'ollama';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import { getMimeType } from 'src/utils/file-management';
import { extname } from 'path';
import { PrismaService } from 'src/services/prisma/prisma.service';
import { FileReaderService } from 'src/services/file-reader/file-reader.service';
import dayjs from 'dayjs';
import { DEFAULT_DATE_TIME_FORMAT } from 'src/utils/constants';

@UseGuards(ApiKeyAuthGuard)
@ApiTags('router')
@Controller('router')
export class RouterController {
  private _logger: Logger = new Logger(RouterController.name, {
    timestamp: true,
  });

  constructor(
    private readonly ollamaService: OllamaService,
    private readonly toolsService: ToolsService,
    private readonly configService: ConfigService,
    private readonly prismaService: PrismaService,
    private readonly fileReaderService: FileReaderService,
  ) {}

  @Post('function')
  @ApiOperation({ summary: 'Process a function request' })
  @ApiBody({ type: FunctionRequest })
  @ApiConsumes('multipart/form-data')
  @ApiResponse({
    status: 200,
    description: 'The message has been received successfully.',
    type: FunctionResponse,
  })
  @UseInterceptors(FileInterceptor('file'))
  async handleFunction(
    @Body() body: FunctionRequest,
    @UploadedFile() file: Express.Multer.File,
  ): Promise<FunctionResponse> {
    const sendAtDate = new Date();

    this._logger.debug(`API Start`, dayjs().format(DEFAULT_DATE_TIME_FORMAT));

    const messages: Message[] = [
      {
        role: 'system',
        content: await this.fileReaderService.readFileContent(
          this.configService.get('OLLAMA_SYSTEM_PROMPT_PATH', ''),
        ),
      },
      { role: 'user', content: body.message },
    ];

    this._logger.debug(
      `First LLM Start`,
      dayjs().format(DEFAULT_DATE_TIME_FORMAT),
    );

    const responseTools = await this.ollamaService.chatTools(
      messages,
      this.toolsService.tools,
    );

    this._logger.debug(
      `First LLM End`,
      dayjs().format(DEFAULT_DATE_TIME_FORMAT),
    );

    let toReturn: FunctionResponse = { answer: responseTools.message.content };
    let answerTools: { tool: string; result: string }[] = [];

    if (responseTools.message.tool_calls) {
      const promises: Promise<{ tool: string; result: any }>[] =
        responseTools.message.tool_calls.map((elem) => {
          const tool = elem.function.name;
          const args = {
            ...elem.function.arguments,
            snapshot: file,
            message: body.message,
          };
          const response: Promise<{
            tool: string;
            result: any;
          }> = this.toolsService
            .executeFunction(tool, args)
            .then(({ result }) => ({
              tool,
              result,
            }));
          return response;
        });

      this._logger.debug(
        `Tools LLM Start`,
        dayjs().format(DEFAULT_DATE_TIME_FORMAT),
      );

      const tools = await Promise.all(promises);

      this._logger.debug(
        `Tools LLM End`,
        dayjs().format(DEFAULT_DATE_TIME_FORMAT),
      );

      const filteredTools = [...tools.filter(({ result }) => !!result)];

      answerTools = [...filteredTools];

      this._logger.debug('answeredTools', answerTools);

      const finalMessages: Message[] = [
        {
          role: 'system',
          content: await this.fileReaderService.readFileContent(
            this.configService.get('OLLAMA_SYSTEM_PROMPT_WITH_TOOLS_PATH', ''),
            {
              tools_data: filteredTools.reduce(
                (a, { tool, result }) =>
                  `${a + '\n'}Answer from ${tool}: ${result}`,
                '',
              ),
            },
          ),
        },
        { role: 'user', content: body.message },
      ];

      this._logger.debug(
        `These are the messages going in the method *chatGeneral*:`,
        finalMessages,
      );

      let responseGeneral = '';
      if (answerTools.length > 0) {
        this._logger.debug(
          `Last LLM Start`,
          dayjs().format(DEFAULT_DATE_TIME_FORMAT),
        );
        responseGeneral = (
          await this.ollamaService.chatGeneral(finalMessages, false)
        ).message.content;
        this._logger.debug(
          `Last LLM End`,
          dayjs().format(DEFAULT_DATE_TIME_FORMAT),
        );
      }

      if (!file) {
        toReturn = {
          answer: responseGeneral,
        };
      } else {
        const fileExtension = extname(file.originalname).toLowerCase();
        const fileMimeType = getMimeType(fileExtension);
        if (file.mimetype !== fileMimeType) {
          throw new BadRequestException(
            `The MIME type of the file does not match the extension. Expected: ${fileMimeType}, Received:${file.mimetype}`,
          );
        }
        const base64Data = file.buffer.toString('base64');
        const base64Url = `data:${file.mimetype};base64,${base64Data}`;

        toReturn = { answer: responseGeneral, file: base64Url };
      }
    }

    if (this.configService.get('DATABASE_URL')) {
      this._logger.debug(
        `DB Ops Start`,
        dayjs().format(DEFAULT_DATE_TIME_FORMAT),
      );
      const insertedMessage = await this.prismaService.message_history.create({
        data: {
          answer: toReturn.answer,
          sent_at: sendAtDate,
          message: body.message,
        },
      });

      let insertedAnswerTools: number[] = [];
      if (answerTools.length > 0) {
        const queryResult =
          await this.prismaService.answer_tools.createManyAndReturn({
            data: answerTools.map(({ result, tool }) => ({
              message_id: insertedMessage.id,
              tool_called: tool,
              answer: result,
            })),
          });
        insertedAnswerTools = queryResult.map(({ id }) => id);
      }

      const {
        embeddings: [messageAnswer, ...tools],
      } = await this.ollamaService.embedding([
        toReturn.answer,
        ...answerTools.map(({ result }) => result),
      ]);

      if (messageAnswer) {
        await this.prismaService.insertVector('answer_embeddings', {
          message_id: { value: insertedMessage.id },
          embedding: { isVector: true, value: messageAnswer },
        });
      }

      if (
        tools?.length > 0 &&
        insertedAnswerTools.length > 0 &&
        insertedAnswerTools.length === tools.length
      ) {
        await this.prismaService.insertVector(
          'answer_tools_embeddings',
          tools.map((elem, i) => ({
            answer_tools_id: { value: insertedAnswerTools[i] },
            embedding: { isVector: true, value: elem },
          })),
        );
      }

      if (toReturn.file) {
        await this.prismaService.images.create({
          data: { message_id: insertedMessage.id, image: toReturn.file },
        });
      }

      this._logger.debug(
        `DB Ops end`,
        dayjs().format(DEFAULT_DATE_TIME_FORMAT),
      );
    }

    this._logger.debug(`API End`, dayjs().format(DEFAULT_DATE_TIME_FORMAT));

    return toReturn;
  }
}
