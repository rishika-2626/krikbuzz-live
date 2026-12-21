import type { Response } from "express";

export function writeChunk(
  res: Response,
  chunk: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (res.destroyed || res.writableEnded) {
      reject(new Error("Response is closed"));
      return;
    }

    function cleanup() {
      res.off("drain", onDrain);
      res.off("close", onClose);
      res.off("error", onError);
    }

    function onDrain() {
      cleanup();
      resolve();
    }

    function onClose() {
      cleanup();
      reject(new Error("Client disconnected"));
    }

    function onError(error: Error) {
      cleanup();
      reject(error);
    }

    res.once("drain", onDrain);
    res.once("close", onClose);
    res.once("error", onError);

    try {
      if (res.write(chunk)) {
        cleanup();
        resolve();
      }
    } catch (error) {
      cleanup();
      reject(error);
    }
  });
}