import type { ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import { pipeline } from 'node:stream/promises';

// Do not buffer an SSE response: headers and each event must reach the viewer immediately.
export async function sendResponse(response: Response, outgoing: ServerResponse, signal: AbortSignal) {
  outgoing.writeHead(response.status, Object.fromEntries(response.headers));
  if (response.headers.get('content-type')?.startsWith('text/event-stream')) outgoing.flushHeaders();
  if (!response.body) { outgoing.end(); return; }
  await pipeline(Readable.fromWeb(response.body as unknown as NodeReadableStream<Uint8Array>), outgoing, { signal });
}
