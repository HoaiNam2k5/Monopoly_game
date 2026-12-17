"""Offline generation only. Requires edge-tts. Run from repository root."""
import asyncio
from pathlib import Path
import edge_tts

lines = [
    "Hai điểm! Đi bộ cho khỏe.",
    "Ba điểm! Nhích nhẹ thôi.",
    "Bốn điểm! Ví còn ổn chứ?",
    "Năm điểm! Đất ơi, anh tới!",
    "Sáu điểm! Lộc tới, lộc tới!",
    "Bảy điểm! Né tiền thuê nào!",
    "Tám điểm! Chuẩn bị chốt đơn!",
    "Chín điểm! Đại gia xuất phát!",
    "Mười điểm! Bay luôn!",
    "Mười một điểm! Phanh đâu rồi?",
    "Mười hai điểm! Hết ga, hết số!",
]
dest = Path("public/voice")
dest.mkdir(parents=True, exist_ok=True)

async def render(total, line, limit):
    async with limit:
        target = dest / f"{total}.mp3"
        if target.exists() and target.stat().st_size > 3000:
            return
        for attempt in range(3):
            try:
                speech = edge_tts.Communicate(line, "vi-VN-NamMinhNeural", rate="+12%")
                await speech.save(str(target.with_suffix(".tmp")))
                target.with_suffix(".tmp").replace(target)
                print(total, flush=True)
                return
            except Exception:
                if attempt == 2:
                    raise
                await asyncio.sleep(2)

async def main():
    limit = asyncio.Semaphore(4)
    await asyncio.gather(*(render(n, s, limit) for n, s in enumerate(lines, 2)))

if __name__ == "__main__":
    asyncio.run(main())
