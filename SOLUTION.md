Тим / Team: **americans**
Членови / Members: **Mila Stevanoska, Jelena Zlatkovikj, Marija Zafirova Gjorgievska**
Тема и предизвик / Theme and challenge: **6. Здравство / Healthcare**

## 1. Идеја / Idea
**МК:** SepsisWatch AI е копилот за рана детекција на сепса за ICU лекари: ризик-скор, објаснување (SHAP) и внес на клинички текст на македонски.
**EN:** SepsisWatch AI is an early-sepsis copilot for ICU doctors: a risk score, explanations (SHAP) and Macedonian clinical-text input.

## 2. Цел / Goal
**МК:** Да се предупреди порано и транспарентно. Успех: AUROC на невидени пациенти и точно извлекување од текст.
**EN:** Warn earlier and transparently. Success = AUROC on unseen patients and correct text extraction.

## 3. Податоци / Data
**МК:** PhysioNet/CinC 2019 (Kaggle „Prediction of Sepsis"), де-идентификувани: спарени сепса/контрола, 700/150/206 парови, поделба по пациент. Балансирани (50/50), па скорот рангира ризик, не е реална веројатност.
**EN:** PhysioNet/CinC 2019 (Kaggle “Prediction of Sepsis”), de-identified: matched sepsis/control, 700/150/206 pairs, split by patient. Balanced (50/50), so the score ranks risk; it is not a real-world probability.

## 4. Модели / Models
**МК:** XGBoost (12-часовен прозорец, витални знаци + лабораторија; AUROC 0.75 на валидација), споредено со логистичка регресија и LSTM; Qwen4 преку VEZILKA за екстракција од текст; SHAP.
**EN:** XGBoost (12-hour window, vitals + labs; validation AUROC 0.75), compared with logistic regression and LSTM; Qwen4 via VEZILKA for text extraction; SHAP.

## 5. Како е направено / How it is built
**МК:** FastAPI + МК/EN интерфејс на Vercel: Пациенти (преглед, профил со SHAP и ентропија, симулација час-по-час на реални тест-пациенти), споредба на модели, нова анализа (внес → потврда → резултат) со автоматско пополнување од текст или псевдоним-ID (без имиња/ЕМБГ).
**EN:** FastAPI + MK/EN UI on Vercel: Patients (overview, profile with SHAP and entropy, hour-by-hour replay of real held-out patients), model comparison, new analysis (input → confirm → result) with auto-fill from text or a pseudonymous ID (no names/national IDs).

## 6. Линк до решението / Link to the solution
Апликација или сервис / App or service: https://sepsiswatch-americans.vercel.app
Како да се проба / How to try it (без најава / no login): Patients → кликни пациент / click a patient; Patients → Simulation → Play; New analysis → „Маж, 67 години, температура 38.9°C, срцева фреквенција 112/min, крвен притисок 90/60, лактат 2.8" → Analyze with AI. Или внесете ID / or just enter an ID: `ICU-103`.
Код (опционално) / Code (optional): https://github.com/MilaStevanoska/SepsisPrediction/tree/feature/sepsiswatch-app

## 7. Што следува во недела / Next steps for Sunday
**МК:** (1) Вистинска база на податоци (сега зачувувањето е само во прелистувачот), што ќе овозможи: заеднички пациенти за целиот тим од секој уред; историја час-по-час по псевдоним-ID, за трендови и ризик низ време и кај нови пациенти; автоматско пополнување по ID на секој уред; најава, контрола на пристап и евиденција на промени. (2) Ретрениран модел на реална преваленца со калибрација. (3) Тест-множество и надворешна валидација.
**EN:** (1) A real database (saving is currently browser-only), which will enable: patients shared by the whole care team on any device; hour-by-hour history per pseudonymous ID, so trends and risk over time also work for new patients; ID auto-fill on every device; login, access control and a change log. (2) Retrain at real-world prevalence with calibration. (3) Held-out test evaluation and external validation.

*Истражувачки прототип, не е за клиничка употреба. / Research prototype, not for clinical use.*
