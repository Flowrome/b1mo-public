import { ConfigService } from '@nestjs/config';

export const checkIfEnvVarExists: (
  envs: string[] | string,
  configService: ConfigService,
) => [boolean, string?] = (envs, configService) => {
  if (Array.isArray(envs)) {
    const toReturn = envs.reduce(
      (a, b) => [
        ...a,
        ...(configService.get(b) ? [] : [`MISSING ENV VAR: ${b}`]),
      ],
      [],
    );
    return [toReturn.length > 0, toReturn.join('\n')];
  } else {
    return configService.get(envs)
      ? [true, `MISSING ENV VAR: ${envs}`]
      : [false];
  }
};
