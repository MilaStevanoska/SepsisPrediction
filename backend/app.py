import os
from pathlib import Path
import joblib, numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from .features import build_features, FEATURES
from . import llm

ROOT = Path(__file__).resolve().parent.parent
MODEL_DIR = ROOT / "model"
app = FastAPI(title="SepsisWatch AI")
_state = {}


def load():
    if _state:
        return _state
    try:
        from xgboost import XGBClassifier
        m = XGBClassifier()
        m.load_model(str(MODEL_DIR / "model.json"))
        _state["model"] = m
        _state["cols"] = joblib.load(MODEL_DIR / "features.joblib")
        _state["medians"] = joblib.load(MODEL_DIR / "train_medians.joblib")
    except FileNotFoundError as e:
        raise HTTPException(503, f"Model file missing: {e.filename}")
    return _state


class Req(BaseModel):
    age: float
    gender: int  # 0 female, 1 male
    hosp_adm_time: float = 0
    rows: list[dict]  # [{hour:int, HR:.., Temp:.., Lactate:..}, ...]


class Text(BaseModel):
    text: str


@app.post("/api/extract")
async def extract(t: Text):
    try:
        return await llm.extract(t.text)
    except Exception as e:
        raise HTTPException(502, f"Extraction failed: {e}")


@app.post("/api/predict")
def predict(r: Req):
    if not r.rows:
        raise HTTPException(400, "At least one hourly row is required")
    s = load()
    X = build_features(r.rows, r.age, r.gender, r.hosp_adm_time, s["medians"])
    X = X.reindex(columns=s["cols"])
    p = float(s["model"].predict_proba(X)[0, 1])
    import xgboost as xgb
    contrib = s["model"].get_booster().predict(xgb.DMatrix(X), pred_contribs=True)
    sv = np.array(contrib).reshape(-1)[:-1]  # last column is the bias term
    top = np.argsort(-np.abs(sv))[:6]
    factors = [{"feature": s["cols"][i], "value": None if np.isnan(X.iloc[0, i]) else float(X.iloc[0, i]),
                "shap": float(sv[i])} for i in top]
    return {"risk": p, "factors": factors}


@app.get("/api/health")
def health():
    try:
        load()
        return {"model_loaded": True}
    except HTTPException as e:
        return {"model_loaded": False, "detail": e.detail}


app.mount("/static", StaticFiles(directory=ROOT / "static"), name="static")


@app.get("/")
def index():
    return FileResponse(ROOT / "static" / "index.html")


# Local runs: serve /app2.js and /data/* from public/ (on Vercel the CDN serves them).
# Mounted last so the routes above take precedence.
if (ROOT / "public").is_dir():
    app.mount("/", StaticFiles(directory=ROOT / "public"), name="public")
