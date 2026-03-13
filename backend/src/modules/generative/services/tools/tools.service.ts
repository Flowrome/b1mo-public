import { Injectable } from '@nestjs/common';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { ChatResponse, Message, Tool } from 'ollama';
import { OllamaService } from 'src/modules/ollama/services/ollama/ollama.service';
import type { message_history } from 'prisma/generated/client';
import { ConfigService } from '@nestjs/config';
import { SearxngClient } from 'searxng-sdk';
import { FileReaderService } from 'src/services/file-reader/file-reader.service';
import { encode } from '@toon-format/toon';
import { HttpService } from '@nestjs/axios';
import { lastValueFrom } from 'rxjs';
import { checkIfEnvVarExists } from 'src/utils/env';
import { RoutingDirectionResponseInterface } from 'src/interfaces/openstreet';

dayjs.extend(utc);
dayjs.extend(timezone);

@Injectable()
export class ToolsService {
  defaultDateAndTimeFormat = 'dddd DD-MM-YYYY HH:mm:ss';
  private searxngClient: SearxngClient;
  private _tools: {
    [key: string]: {
      function: (args?: { [key: string]: any }) => any;
      tool: {
        description?: string;
        type?: string;
        parameters?: {
          type?: string;
          $defs?: any;
          items?: any;
          required?: string[];
          properties?: {
            [key: string]: {
              type?: string | string[];
              items?: any;
              description?: string;
              enum?: any[];
            };
          };
        };
      };
    };
  };

  constructor(
    private readonly ollamaService: OllamaService,
    private readonly configService: ConfigService,
    private readonly fileReaderService: FileReaderService,
    private readonly httpService: HttpService,
  ) {
    this.searxngClient = new SearxngClient({
      baseUrl: configService.get('SEARXNG_URL', 'http://searxng.lan/search'),
    });
    this._tools = {
      get_date_and_time: {
        function: (args: { message: string }) => this.getDateAndTime(args),
        tool: {
          description: `Retrieve date and time using this format ${this.defaultDateAndTimeFormat}`,
        },
      },
      analyze_images_and_views: {
        function: (args: {
          snapshot: Express.Multer.File;
          message: string;
        }) => {
          return this.analyzeImagesAndViews(args);
        },
        tool: {
          description: `It enters in action when the user is asking about images/photo or what it is seeing in this moment and it analyze images content and return details and content of that image, used when user is asking for image analysis or to take photos, it can see picture, photos, images, webcam`,
        },
      },
      web_search: {
        function: (args: {
          category: 'news' | 'science' | 'general';
          message: string;
        }) => {
          return this.webSearch(args);
        },
        tool: {
          description: `It looks on the web using searxng api, it sends a category where to look between these: news, science, general`,
          parameters: {
            type: 'object',
            required: ['category'],
            properties: {
              category: {
                type: 'string',
                enum: ['news', 'general', 'science'],
                description:
                  'available values: news, science, general, used for web search category, default is general',
              },
            },
          },
        },
      },
      meteo_search: {
        function: (args: {
          location: string;
          day: string;
          message: string;
        }) => {
          return this.meteoSearch(args);
        },
        tool: {
          description: `It returns the weather info, optional parameters location and date, use this also if not provided`,
          parameters: {
            type: 'object',
            properties: {
              location: {
                type: 'string',
                description:
                  'location of where to get weather info (ex: Milan, Rome, London etc..)',
              },
              day: {
                type: 'string',
                description:
                  'indicates a period of time of when to get weather info (ex: Tomorrow, Day after Tomorrow, two days from today, or date in ISO 8601 format)',
              },
            },
            required: [],
          },
        },
      },
      route_search: {
        function: (args: {
          locationStart: string;
          locationEnd: string;
          message: string;
        }) => {
          return this.routeSearch(args);
        },
        tool: {
          description: `It returns the info of the route to a location, it respond also when the user ask the time needed to a certain location`,
          parameters: {
            type: 'object',
            properties: {
              locationStart: {
                type: 'string',
                description:
                  'starting location point, like a city, a street or some coordinates',
              },
              locationEnd: {
                type: 'string',
                description:
                  'ending location point, like a city, a street or some coordinates',
              },
            },
            required: ['locationEnd'],
          },
        },
      },
    };
  }

  get tools(): Tool[] {
    return Object.keys(this._tools).map((key) => ({
      type: 'function',
      function: { name: key, ...this._tools[key].tool },
    }));
  }

  parseDbMessageHistory(messages: message_history[]): Message[] {
    const parsedMessages: Message[] = messages.reduce(
      (a, { message, answer }) => {
        return [
          ...a,
          { content: message, role: 'user' },
          { content: answer, role: 'assistant' },
        ];
      },
      [],
    );
    return parsedMessages;
  }

  async executeFunction(
    name: string,
    args?: Record<string, any>,
  ): Promise<{ result: any }> {
    return {
      result: await this._tools[name].function(args),
    };
  }

  async getDateAndTime({
    tz = this.configService.get('TZ', 'Europe/Rome'),
    message,
  }: {
    tz?: string;
    message: string;
  }): Promise<string> {
    const currentDateTime = dayjs()
      .tz(tz)
      .format(this.defaultDateAndTimeFormat);

    const responseLlm: ChatResponse = await this.ollamaService.chatGeneral(
      [
        {
          role: 'system',
          content: await this.fileReaderService.readFileContent(
            this.configService.get('OLLAMA_SYSTEM_PROMPT_WITH_DATA_PATH', ''),
            {
              external_data: `DATE AND TIME: ${currentDateTime}`,
            },
          ),
        },
        { role: 'user', content: message },
      ],
      false,
    );

    return responseLlm.message.content;
  }

  async analyzeImagesAndViews({
    snapshot,
    message,
  }: {
    snapshot: Express.Multer.File;
    message: string;
  }): Promise<string | null> {
    if (!snapshot) {
      return null;
    }
    const responseVision: ChatResponse = await this.ollamaService.chatVision(
      [
        {
          role: 'system',
          content: await this.fileReaderService.readFileContent(
            this.configService.get('OLLAMA_SYSTEM_PROMPT_WITH_IMAGE_PATH', ''),
          ),
        },
        {
          role: 'user',
          content: message,
          images: [new Uint8Array(snapshot.buffer)],
        },
      ],
      false,
    );
    return responseVision.message.content;
  }

  async webSearch({
    category,
    message,
  }: {
    category: 'news' | 'general' | 'science';
    message: string;
  }): Promise<string> {
    if (checkIfEnvVarExists('SEARXNG_URL', this.configService)[0]) {
      return checkIfEnvVarExists('SEARXNG_URL', this.configService)[1] || '';
    }
    const responseSearch = await this.searxngClient
      .search(message)
      .categories(category)
      .safesearch(0)
      .execute();
    const elements = responseSearch.results
      .slice(0, 5)
      .map(({ content, title, url }) => ({ content, title, url }));

    const toon = encode(elements, {
      indent: 2,
      delimiter: ',',
      keyFolding: 'off',
      flattenDepth: Infinity,
    });
    const responseOllama = await this.ollamaService.chatGeneral(
      [
        {
          role: 'system',
          content: await this.fileReaderService.readFileContent(
            this.configService.get(
              'OLLAMA_SYSTEM_PROMPT_WITH_WEB_SEARCH_PATH',
              '',
            ),
            { websearch_data: toon },
          ),
        },
        { role: 'user', content: message },
      ],
      false,
    );

    return responseOllama.message.content;
  }

  async meteoSearch({
    message,
    location = this.configService.get('LOCATION', 'Milan'),
    day = dayjs().format('DD-MM-YYYY'),
  }: {
    message: string;
    location: string;
    day: string;
  }): Promise<string> {
    const envsToCheck = checkIfEnvVarExists(
      ['OPENWEATHERMAP_BASE_URL', 'OPENSTREET_BASE_URL'],
      this.configService,
    );
    if (envsToCheck[0]) {
      return envsToCheck[1] || '';
    }
    let daysMissing = 0;
    if (this.configService.get('OPENWEATHERMAP_PRICED', false) === 'true') {
      const today = dayjs().format('(ddd), DD-MM-YYYY');
      const responseDay = await this.ollamaService.chatGeneral(
        [
          {
            role: 'system',
            content: await this.fileReaderService.readFileContent(
              this.configService.get(
                'OLLAMA_SYSTEM_PROMPT_METEO_DAYS_MISSING',
                '',
              ),
              { day, message, today },
            ),
          },
          {
            role: 'user',
            content: `How many days are missing from today: "${today}" to this day:"${day}"?`,
          },
        ],
        false,
      );

      daysMissing = Number(responseDay.message.content);
    }

    const { lat, lon } = await lastValueFrom(
      this.httpService.get(
        `${this.configService.get('OPENSTREET_BASE_URL')}/search`,
        {
          params: { q: location, format: 'json', limit: 1 },
          headers: {
            'User-Agent': this.configService.get('OPENSTREET_UA'),
            Referer: this.configService.get('OPENSTREET_REF'),
          },
        },
      ),
    ).then((response) => response.data[0] as { lat: string; lon: string });

    const weatherData = await lastValueFrom(
      this.httpService.get(
        `${this.configService.getOrThrow('OPENWEATHERMAP_BASE_URL')}/${daysMissing > 0 ? 'forecast/daily' : 'weather'}`,
        {
          params: {
            appid: this.configService.getOrThrow('OPENWEATHERMAP_API_KEY'),
            lat,
            lon,
            exclude: 'current,minutely,hourly,alerts',
            units: 'metric',
          },
        },
      ),
    ).then((response) => response.data as Record<string, any>);

    const toon = encode(weatherData, {
      indent: 2,
      delimiter: ',',
      keyFolding: 'off',
      flattenDepth: Infinity,
    });

    const responseOllama = await this.ollamaService.chatGeneral(
      [
        {
          role: 'system',
          content: await this.fileReaderService.readFileContent(
            this.configService.get('OLLAMA_SYSTEM_PROMPT_WITH_METEO_PATH', ''),
            { meteo_data: toon, location, day },
          ),
        },
        { role: 'user', content: message },
      ],
      false,
    );

    return responseOllama.message.content;
  }

  async routeSearch({
    message,
    locationStart = this.configService.get('LOCATION', 'Milan'),
    locationEnd,
  }: {
    message: string;
    locationStart: string;
    locationEnd: string;
  }): Promise<string> {
    const envsToCheck = checkIfEnvVarExists(
      ['OPENSTREET_BASE_URL', 'OPENSTREET_BASE_URL_ROUTING'],
      this.configService,
    );
    if (envsToCheck[0]) {
      return envsToCheck[1] || '';
    }
    const { lat: latStart, lon: lonStart } = await lastValueFrom(
      this.httpService.get(
        `${this.configService.get('OPENSTREET_BASE_URL')}/search`,
        {
          params: { q: locationStart, format: 'json', limit: 1 },
          headers: {
            'User-Agent': this.configService.get('OPENSTREET_UA'),
            Referer: this.configService.get('OPENSTREET_REF'),
          },
        },
      ),
    ).then((response) => response.data[0] as { lat: string; lon: string });

    const { lat: latEnd, lon: lonEnd } = await lastValueFrom(
      this.httpService.get(
        `${this.configService.get('OPENSTREET_BASE_URL')}/search`,
        {
          params: { q: locationEnd, format: 'json', limit: 1 },
          headers: {
            'User-Agent': this.configService.get('OPENSTREET_UA'),
            Referer: this.configService.get('OPENSTREET_REF'),
          },
        },
      ),
    ).then((response) => response.data[0] as { lat: string; lon: string });

    const routeData: RoutingDirectionResponseInterface = await lastValueFrom(
      this.httpService.get(
        `${this.configService.get('OPENSTREET_BASE_URL_ROUTING')}/routed-car/route/v1/driving/${lonStart},${latStart};${lonEnd},${latEnd}`,
        {
          params: { overview: false, alternatives: false },
          headers: {
            'User-Agent': this.configService.get('OPENSTREET_UA'),
            Referer: this.configService.get('OPENSTREET_REF'),
          },
        },
      ),
    ).then((response) => response.data as RoutingDirectionResponseInterface);

    const toon = encode(routeData, {
      indent: 2,
      delimiter: ',',
      keyFolding: 'off',
      flattenDepth: Infinity,
    });

    const responseOllama = await this.ollamaService.chatGeneral(
      [
        {
          role: 'system',
          content: await this.fileReaderService.readFileContent(
            this.configService.get(
              'OLLAMA_SYSTEM_PROMPT_ROUTE_DIRECTION_PATH',
              '',
            ),
            { route_data: toon },
          ),
        },
        { role: 'user', content: message },
      ],
      false,
    );

    return responseOllama.message.content;
  }
}
