import { Injectable } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from 'prisma/generated/client';
import pgvector from 'pgvector';

@Injectable()
export class PrismaService extends PrismaClient {
  constructor() {
    if (process.env.DATABASE_URL) {
      const adapter = new PrismaPg({
        connectionString: process.env.DATABASE_URL,
      });
      super({ adapter });
    } else {
      super();
    }
  }

  async insertVector(
    table: string,
    data:
      | Record<string, { isVector?: boolean; value: any }>
      | Record<string, { isVector?: boolean; value: any }>[],
  ): Promise<void> {
    if (!process.env.DATABASE_URL) {
      return;
    }
    if (Array.isArray(data)) {
      const keys = Object.keys(data[0]);
      const values: string[] = data.map((elem) => {
        return `(${Object.values(elem)
          .map(({ isVector, value }) => {
            const toReturn: any = isVector
              ? `ARRAY${pgvector.toSql(value)}::vector`
              : value;
            return toReturn as unknown;
          })
          .join(', ')})`;
      });
      const query = `INSERT INTO ${table} (${keys.join(', ')}) VALUES ${values.join(', ')}`;
      await this.$executeRawUnsafe(`${query}`);
    } else {
      const keys = Object.keys(data);
      const values: any[] = Object.values(data).map(({ isVector, value }) => {
        const toReturn: any = isVector
          ? `ARRAY${pgvector.toSql(value)}::vector`
          : value;
        return toReturn as unknown;
      });
      const query = `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${values.join(', ')})`;
      await this.$executeRawUnsafe(`${query}`);
    }
  }
}
