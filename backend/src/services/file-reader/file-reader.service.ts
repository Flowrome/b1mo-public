import { Injectable } from '@nestjs/common';
import { promises as fs } from 'fs';

@Injectable()
export class FileReaderService {
  private readCache: Record<string, string> = {};

  async readFileContent(
    path: string,
    toReplace: Record<string, string> | null = null,
    dontSave: boolean = false,
  ): Promise<string> {
    try {
      const extension = path.split('.').pop()?.toLowerCase();
      if (extension !== 'txt' && extension !== 'md') {
        throw new Error('Not a txt or md file');
      }

      let toReturn = '';

      if (this.readCache[path]) {
        toReturn = !toReplace
          ? this.readCache[path]
          : this.replaceVars(this.readCache[path], toReplace);
      } else {
        const content = await fs.readFile(path, 'utf-8');
        if (!dontSave) {
          this.readCache[path] = content;
        }
        toReturn = !toReplace ? content : this.replaceVars(content, toReplace);
      }

      return toReturn;
    } catch (error) {
      if (error.code === 'ENOENT') {
        throw new Error(`Not found: ${path}`);
      }
      throw new Error(`Error while reading the file: ${error.message}`);
    }
  }

  private replaceVars(text: string, variables: Record<string, string>): string {
    const regex = /\${(.*?)}/g;
    return text.replace(regex, (match, varName) => {
      return Object.hasOwn(variables, varName) ? variables[varName] : match;
    });
  }
}
