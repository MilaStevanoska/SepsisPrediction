"""Feature pipeline copied from the training notebook (12h window, no entropy)."""
import numpy as np
import pandas as pd

VITALS = ["HR", "MAP", "O2Sat", "SBP", "Resp", "DBP", "Temp"]
STATIC = ["Age", "Gender"]
CONTEXT = ["ICULOS", "HospAdmTime"]
FEATURES = VITALS + STATIC + CONTEXT
LABS = ["Lactate", "WBC", "Creatinine", "Platelets", "Glucose", "BUN", "pH"]
WINDOW = 12


def _window(rows, age, gender, hosp_adm_time):
    """rows: list of dicts with 'hour' + vitals/labs (None = missing). Returns 12-row DataFrame."""
    df = pd.DataFrame(rows).sort_values("hour").tail(WINDOW)
    end = int(df["hour"].max())
    full = pd.DataFrame({"ICULOS": range(end - WINDOW + 1, end + 1)})
    df = df.rename(columns={"hour": "ICULOS"})
    full = full.merge(df, on="ICULOS", how="left")
    for c in VITALS + LABS:
        if c not in full:
            full[c] = np.nan
        full[c] = pd.to_numeric(full[c], errors="coerce")
    full["Age"], full["Gender"], full["HospAdmTime"] = age, gender, hosp_adm_time
    return full


def build_features(rows, age, gender, hosp_adm_time, medians):
    w = _window(rows, age, gender, hosp_adm_time)
    raw = w[FEATURES].to_numpy(dtype=float)
    mask = np.isnan(raw).astype(float)
    imp = pd.DataFrame(raw, columns=FEATURES).ffill()
    imp = imp.fillna(pd.Series(medians, index=FEATURES))
    X = imp.to_numpy()
    t = np.arange(WINDOW)
    tc = t - t.mean()
    f = {}
    for v in VITALS:
        j = FEATURES.index(v)
        s = X[:, j]
        f[f"{v}_mean"] = s.mean()
        f[f"{v}_std"] = s.std()
        f[f"{v}_min"] = s.min()
        f[f"{v}_max"] = s.max()
        f[f"{v}_range"] = np.ptp(s)
        f[f"{v}_last"] = s[-1]
        f[f"{v}_slope"] = float(s @ tc) / float(np.sum(tc ** 2))
        f[f"{v}_missing_ratio"] = mask[:, j].mean()
    for c in STATIC + CONTEXT:
        f[c] = X[-1, FEATURES.index(c)]
    for lab in LABS:
        vals = w[lab].dropna()
        f[f"{lab}_count"] = len(vals)
        f[f"{lab}_last"] = vals.iloc[-1] if len(vals) else np.nan
        f[f"{lab}_mean"] = vals.mean() if len(vals) else np.nan
        f[f"{lab}_max"] = vals.max() if len(vals) else np.nan
    return pd.DataFrame([f])
