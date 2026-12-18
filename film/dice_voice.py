"""Offline generation only. Requires edge-tts. Run from repository root."""
import asyncio
from pathlib import Path
import edge_tts

lines = ["Hai", "Ba", "Bốn", "Năm", "Sáu", "Bảy", "Tám", "Chín.",
         "Mười", "Mười một", "Mười hai"]
dest = Path("public/voice")
dest.mkdir(parents=True, exist_ok=True)

async def render(total, line, limit):
    async with limit:
        target = dest / f"{total}.mp3"
        for attempt in range(3):
            try:
                speech = edge_tts.Communicate(line, "vi-VN-NamMinhNeural")
                await speech.save(str(target.with_suffix(".tmp")))
                target.with_suffix(".tmp").replace(target)
                print(total, flush=True)
                return
            except Exception:
                target.with_suffix(".tmp").unlink(missing_ok=True)
                if attempt == 2:
                    raise
                await asyncio.sleep(2)

async def main():
    limit = asyncio.Semaphore(4)
    await asyncio.gather(*(render(n, s, limit) for n, s in enumerate(lines, 2)))

if __name__ == "__main__":
    asyncio.run(main())
