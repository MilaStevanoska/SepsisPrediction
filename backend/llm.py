import json, os, re
import httpx
from dotenv import load_dotenv

load_dotenv()
PROMPT = """Extract patient data from the clinical text (Macedonian or English). Reply with ONLY a JSON object with keys:
age (years), gender (0=female,1=male), HR (heart rate /min), Temp (C), Resp (/min), SBP, DBP, MAP, O2Sat (%),
Lactate (mmol/L), WBC (x10^9/L), Creatinine, Platelets, Glucose, BUN, pH.
Also include "history": an array of EARLIER readings, one object per earlier hour, each with
hours_ago (positive integer: hours before the current reading, 1 = one hour earlier) and any of
HR, Temp, Resp, SBP, DBP, MAP, O2Sat that are stated for that hour. Use [] if no earlier readings are given.
The top-level values are the CURRENT (latest) reading. Use null for anything not stated. Never invent values."""


async def extract(text: str) -> dict:
    base = os.environ.get("LITELLM_BASE_URL", "").rstrip("/")
    if not base:
        raise RuntimeError("LITELLM_BASE_URL is not set in .env")
    async with httpx.AsyncClient(timeout=60) as c:
        r = await c.post(
            f"{base}/chat/completions",
            headers={"Authorization": f"Bearer {os.environ['LITELLM_API_KEY']}"},
            json={"model": os.environ.get("LLM_MODEL", "qwen4-1"), "temperature": 0,
                  "chat_template_kwargs": {"enable_thinking": False},
                  "messages": [{"role": "system", "content": PROMPT},
                               {"role": "user", "content": text}]},
        )
    r.raise_for_status()
    out = r.json()["choices"][0]["message"]["content"]
    m = re.search(r"\{.*\}", out, re.S)
    return json.loads(m.group(0)) if m else {}
