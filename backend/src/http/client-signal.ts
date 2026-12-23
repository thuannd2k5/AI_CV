import type { Response } from 'express';

export async function whileClientConnected<T>(
  response: Response,
  work: (signal: AbortSignal) => Promise<T>,
): Promise<T | undefined> {
  if (response.destroyed) return;
  const controller = new AbortController();
  const disconnect = () => controller.abort();
  response.once('close', disconnect);

  try {
    const result = await work(controller.signal);
    if (!controller.signal.aborted) return result;
  } catch (error) {
    if (!controller.signal.aborted) throw error;
  } finally {
    response.off('close', disconnect);
  }
}
