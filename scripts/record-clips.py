"""Records clips with edge-tts. Used by make-audio.ts, which sends the jobs as JSON on stdin:
[{"voice": "...", "text": "...", "file": "..."}]

One process handles every clip, a few at a time: starting Python once per phrase was the
slowest part of recording.
"""
import asyncio
import json
import os
import sys

import edge_tts

AT_ONCE = int(os.environ.get("AT_ONCE", 6))
ATTEMPTS = 4
MIN_BYTES = 1000


async def record(job):
    # Write to a temporary file and rename when complete, so an interrupted run never
    # leaves a half-written clip that later runs would skip.
    partial = job["file"] + ".part"
    for attempt in range(1, ATTEMPTS + 1):
        try:
            await asyncio.wait_for(edge_tts.Communicate(job["text"], job["voice"]).save(partial), 60)
            if os.path.getsize(partial) < MIN_BYTES:
                raise RuntimeError("the clip is suspiciously small")
            os.replace(partial, job["file"])
            return
        except Exception as e:
            if attempt == ATTEMPTS:
                raise RuntimeError(f'could not record "{job["text"]}": {e!r}') from e
            await asyncio.sleep(2 * attempt)  # the service hiccups now and then


async def main():
    jobs = json.load(sys.stdin)
    todo = iter(jobs)
    done = 0

    async def worker():
        nonlocal done
        for job in todo:
            await record(job)
            done += 1
            if done % 200 == 0:
                print(f"  {done}/{len(jobs)} clips…", flush=True)

    await asyncio.gather(*(worker() for _ in range(AT_ONCE)))


if __name__ == "__main__":
    sys.stdin.reconfigure(encoding="utf-8")
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    try:
        asyncio.run(main())
    except RuntimeError as e:
        sys.exit(str(e))
