import { Worker, type WorkerOptions } from "node:worker_threads";

/**
 * Sends one request to a pool of threads and resolves with its answer.
 * A request may also be given as JSON text, which the thread then parses itself.
 */
export type Ask<Answer> = (request: object | string) => Promise<Answer>;

/** Threads that work on requests in parallel, and the means to stop them. */
export type ThreadPool<Answer> = {
  ask: Ask<Answer>;
  stop: () => Promise<void>;
};

/** What a thread posts back for each request, in the order it received them. */
export type ThreadReply<Answer> = { answer: Answer } | { error: string };

type Request<Answer> = {
  message: object | string;
  resolve: (answer: Answer) => void;
  reject: (error: Error) => void;
};

type Thread<Answer> = { worker: Worker; current?: Request<Answer> };

/**
 * Starts `threadCount` threads running `script`, each of which must answer every request it receives with one
 * `ThreadReply`. Each thread works on one request at a time and takes the next waiting one once it is done,
 * so that a thread with long requests does not hold up the others.
 */
export function startThreadPool<Answer>(
  script: string | URL,
  options: WorkerOptions,
  threadCount: number,
): ThreadPool<Answer> {
  const waiting: Request<Answer>[] = [];
  const threads: Thread<Answer>[] = [];
  const handOut = (thread: Thread<Answer>) => {
    thread.current = waiting.shift();
    if (thread.current) thread.worker.postMessage(thread.current.message);
  };
  for (let count = 0; count < threadCount; count++)
    threads.push(startThread(new Worker(script, options), handOut));
  const ask: Ask<Answer> = (message) =>
    new Promise((resolve, reject) => {
      waiting.push({ message, resolve, reject });
      const idle = threads.find((thread) => !thread.current);
      if (idle) handOut(idle);
    });
  const stop = async () => {
    await Promise.all(threads.map((thread) => thread.worker.terminate()));
  };
  return { ask, stop };
}

function startThread<Answer>(
  worker: Worker,
  handOut: (thread: Thread<Answer>) => void,
): Thread<Answer> {
  const thread: Thread<Answer> = { worker };
  worker.on("message", (reply: ThreadReply<Answer>) => {
    const done = thread.current;
    handOut(thread);
    if ("answer" in reply) done?.resolve(reply.answer);
    else done?.reject(new Error(reply.error));
  });
  worker.on("error", (error: Error) => {
    thread.current?.reject(error);
    thread.current = undefined;
  });
  return thread;
}
