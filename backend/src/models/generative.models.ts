import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional } from 'class-validator';

export class FunctionRequest {
  @IsNotEmpty()
  @ApiProperty({
    description: 'Message to be processed',
    example: 'Hello, this is a test message',
  })
  message: string;
  @ApiProperty({
    description: 'Image to upload',
    type: 'string',
    format: 'binary',
    required: false,
  })
  @IsOptional()
  file?: any;
}

export class FunctionResponse {
  @ApiProperty({
    description: 'AI answer message',
    example: 'Hello, this is a test message',
  })
  answer: string;
  @IsOptional()
  @ApiProperty({
    description: 'Optional sent image in base64',
  })
  file?: string;
}
