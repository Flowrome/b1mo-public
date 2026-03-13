import { Module } from '@nestjs/common';
import { MulterModule as MulterModuleDefault } from '@nestjs/platform-express';

@Module({
  imports: [
    MulterModuleDefault.register({
      limits: {
        fileSize: 1024 * 1024 * 3,
      },
      fileFilter: (req, file, cb) => {
        const allowedMimes = ['image/jpeg', 'image/png'];
        if (allowedMimes.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(new Error('NOT ALLOWED FILE TYPE'), false);
        }
      },
    }),
  ],
})
export class MulterModule {}
