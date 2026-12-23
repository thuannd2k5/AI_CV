import { Injectable } from '@nestjs/common';
import { fileURLToPath } from 'node:url';
import {
  getDocument,
  PasswordException,
  VerbosityLevel,
} from 'pdfjs-dist/legacy/build/pdf.mjs';
import { ApiFailure } from '../http/api-failure.js';

const pdfAssets = fileURLToPath(
  new URL('.', import.meta.resolve('pdfjs-dist/package.json')),
).replaceAll('\\', '/');

@Injectable()
export class CvService {
  async extractText(buffer: Buffer, signal: AbortSignal): Promise<string> {
    signal.throwIfAborted();
    if (buffer.length === 0) {
      throw new ApiFailure(
        400,
        'EMPTY_PDF',
        'Tệp PDF trống. Hãy chọn CV khác.',
      );
    }

    if (!buffer.subarray(0, 1024).includes('%PDF-')) {
      throw new ApiFailure(
        415,
        'INVALID_PDF_TYPE',
        'Tệp đã chọn không phải PDF.',
      );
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
    let teardown: Promise<void> | undefined;
    const destroy = () => {
      teardown ??= loadingTask.destroy().catch(() => {});
    };
    signal.addEventListener('abort', destroy, { once: true });

    try {
      const document = await loadingTask.promise;
      for (let number = 1; number <= document.numPages; number += 1) {
        signal.throwIfAborted();
        const page = await document.getPage(number);
        const { items } = await page.getTextContent();
        const text = items
          .map((item) =>
            'str' in item ? item.str + (item.hasEOL ? '\n' : '') : '',
          )
          .join('')
          .trim();

        if (text) pages.push(text);
        page.cleanup();
      }
      signal.throwIfAborted();
    } catch (error) {
      signal.throwIfAborted();
      if (error instanceof PasswordException) {
        throw new ApiFailure(
          422,
          'PDF_PASSWORD_REQUIRED',
          'PDF được khóa bằng mật khẩu. Hãy tải lên bản đã mở khóa.',
        );
      }

      throw new ApiFailure(
        422,
        'PDF_UNREADABLE',
        'Không đọc được PDF. Hãy xuất lại CV dưới dạng PDF và thử lại.',
      );
    } finally {
      signal.removeEventListener('abort', destroy);
      destroy();
      await teardown;
    }

    if (pages.length === 0) {
      throw new ApiFailure(
        422,
        'PDF_NO_TEXT',
        'PDF không có lớp văn bản. Hãy chọn bản PDF có thể bôi đen chữ hoặc chạy OCR trước.',
      );
    }

    return pages.join('\n\n');
  }
}
