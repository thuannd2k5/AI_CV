import {
  BadRequestException,
  Injectable,
  UnprocessableEntityException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { fileURLToPath } from 'node:url';
import {
  getDocument,
  PasswordException,
  VerbosityLevel,
} from 'pdfjs-dist/legacy/build/pdf.mjs';

const pdfAssets = fileURLToPath(
  new URL('.', import.meta.resolve('pdfjs-dist/package.json')),
).replaceAll('\\', '/');

@Injectable()
export class CvService {
  async extractText(buffer: Buffer): Promise<string> {
    if (buffer.length === 0) {
      throw new BadRequestException('Tệp PDF trống. Hãy chọn CV khác.');
    }

    if (!buffer.subarray(0, 1024).includes('%PDF-')) {
      throw new UnsupportedMediaTypeException('Tệp đã chọn không phải PDF.');
    }

    const loadingTask = getDocument({
      data: new Uint8Array(buffer),
      cMapUrl: `${pdfAssets}cmaps/`,
      standardFontDataUrl: `${pdfAssets}standard_fonts/`,
      wasmUrl: `${pdfAssets}wasm/`,
      stopAtErrors: true,
      verbosity: VerbosityLevel.ERRORS,
    });
    const pages: string[] = [];

    try {
      const document = await loadingTask.promise;
      for (let number = 1; number <= document.numPages; number += 1) {
        const page = await document.getPage(number);
        const { items } = await page.getTextContent();
        const text = items
          .map((item) => ('str' in item ? item.str + (item.hasEOL ? '\n' : '') : ''))
          .join('')
          .trim();

        if (text) pages.push(text);
        page.cleanup();
      }
    } catch (error) {
      if (error instanceof PasswordException) {
        throw new UnprocessableEntityException(
          'PDF được khóa bằng mật khẩu. Hãy tải lên bản đã mở khóa.',
        );
      }

      throw new UnprocessableEntityException(
        'Không đọc được PDF. Hãy xuất lại CV dưới dạng PDF và thử lại.',
      );
    } finally {
      await loadingTask.destroy();
    }

    if (pages.length === 0) {
      throw new UnprocessableEntityException(
        'PDF không có lớp văn bản. Hãy chọn bản PDF có thể bôi đen chữ hoặc chạy OCR trước.',
      );
    }

    return pages.join('\n\n');
  }
}
