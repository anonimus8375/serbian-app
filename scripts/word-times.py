"""When each word of a clip starts. Used by make-audio.ts, which sends the jobs as JSON on
stdin, [{"voice": "...", "text": "..."}], and gets back a line of JSON for each on stdout:
[index, bytes of the audio, [[word, start in seconds, end], ...]]

Nothing is recorded: the service reads the text again in the same way, and the number of bytes
tells whether these times are those of the clip on disk.
"""
import asyncio
import json
import os
import sys

import edge_tts

AT_ONCE = int(os.environ.get("AT_ONCE", 6))
ATTEMPTS = 4


async def times(job):
    size, words = 0, []
    async for part in edge_tts.Communicate(job["text"], job["voice"], boundary="WordBoundary").stream():
        if part["type"] == "audio":
            size += len(part["data"])
        else:
            start = part["offset"] / 1e7
            words.append([part["text"], round(start, 2), round(start + part["duration"] / 1e7, 2)])
    if not words:
        raise RuntimeError("no word times came back")
    return size, words


async def main():
    jobs = json.load(sys.stdin)
    todo = iter(enumerate(jobs))

    async def worker():
        for i, job in todo:
            for attempt in range(1, ATTEMPTS + 1):
                try:
                    size, words = await asyncio.wait_for(times(job), 60)
                    print(json.dumps([i, size, words], ensure_ascii=False), flush=True)
                    break
                except Exception as e:
                    if attempt == ATTEMPTS:
                        raise RuntimeError(f'no times for "{job["text"]}": {e!r}') from e
                    await asyncio.sleep(2 * attempt)  # the service hiccups now and then

    await asyncio.gather(*(worker() for _ in range(AT_ONCE)))


if __name__ == "__main__":
    sys.stdin.reconfigure(encoding="utf-8")
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    try:
        asyncio.run(main())
    except RuntimeError as e:
        sys.exit(str(e))
