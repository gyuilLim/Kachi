import { EventType, type BaseEvent } from '@ag-ui/core';
import { EventEncoder } from '@ag-ui/encoder';
import type { ResearchService } from './service.ts';
import { activeStatuses, type ResearchPhase, type ResearchState } from './types.ts';

export function researchEventStream(service: ResearchService, repo: string, threadId: string, runId: string, signal: AbortSignal): Response {
  const encoder = new EventEncoder({ accept: 'text/event-stream' });
  const bytes = new TextEncoder();
  let dispose = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      let step: ResearchPhase | null = null;
      let unsubscribe = () => {};
      let heartbeat: ReturnType<typeof setInterval> | undefined;
      const send = (event: BaseEvent) => { if (!closed) controller.enqueue(bytes.encode(encoder.encode({ ...event, timestamp: Date.now() }))); };
      dispose = () => {
        if (closed) return;
        closed = true; unsubscribe(); clearInterval(heartbeat); signal.removeEventListener('abort', dispose);
        try { controller.close(); } catch { /* The reader may already have cancelled its stream. */ }
      };
      if (signal.aborted) { dispose(); return; }
      signal.addEventListener('abort', dispose, { once: true });
      send({ type: EventType.RUN_STARTED, threadId, runId });
      const update = (state: ResearchState) => {
        if (closed) return;
        // Search excerpts are kept on the server; the UI only needs source metadata and validated claims.
        const snapshot: ResearchState = { ...state, run: state.run ? { ...state.run, result: state.run.result ? { ...state.run.result, evidence: state.run.result.evidence.map(item => ({ ...item, excerpt: '' })) } : null } : null };
        send({ type: EventType.STATE_SNAPSHOT, snapshot });
        const run = state.run;
        const active = run && activeStatuses.has(run.status);
        const nextStep = active && run.status === 'running' ? run.phase || 'collecting' : null;
        if (step !== nextStep) {
          if (step) send({ type: EventType.STEP_FINISHED, stepName: step });
          step = nextStep;
          if (step) send({ type: EventType.STEP_STARTED, stepName: step });
        }
        if (active) return;
        if (run?.status === 'failed') send({ type: EventType.RUN_ERROR, message: run.error || '자료 조사를 완료하지 못했어요.', code: 'RESEARCH_FAILED' });
        else {
          if (run?.result?.synthesis && ['completed', 'partial'].includes(run.status)) {
            const messageId = `summary-${run.id}`;
            send({ type: EventType.TEXT_MESSAGE_START, messageId, role: 'assistant' });
            send({ type: EventType.TEXT_MESSAGE_CONTENT, messageId, delta: run.result.synthesis.overview.text });
            send({ type: EventType.TEXT_MESSAGE_END, messageId });
          }
          send({ type: EventType.RUN_FINISHED, threadId, runId, result: { status: run?.status ?? 'idle', researchRunId: run?.id ?? null } });
        }
        dispose();
      };
      unsubscribe = service.subscribe(repo, update);
      heartbeat = setInterval(() => { if (!closed) controller.enqueue(bytes.encode(': keep-alive\n\n')); }, 15_000);
      heartbeat.unref();
      update(service.state(repo));
    },
    // Closing a viewer detaches its subscription; cancellation is an explicit, separate command.
    cancel() { dispose(); },
  });
  return new Response(stream, { headers: { 'Content-Type': encoder.getContentType(), 'Cache-Control': 'private, no-store, no-transform', 'X-Accel-Buffering': 'no', 'X-Content-Type-Options': 'nosniff' } });
}
