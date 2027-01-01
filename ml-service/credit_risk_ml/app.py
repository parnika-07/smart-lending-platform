"""Flask REST API for the explainable credit-risk model.

Models are loaded once at start-up and never retrained on requests.

Run:  python app.py      (default http://127.0.0.1:5000)
Env:  FLASK_HOST, FLASK_PORT
"""
import logging
import os

from flask import Flask, jsonify, request
from werkzeug.exceptions import HTTPException

import config
from src.counterfactual import counterfactual
from src.explain import explain_record, get_explainer
from src.predict import (ValidationError, load_metadata, load_pipeline,
                         predict_risk, validate_features)

log = logging.getLogger("credit_risk_api")


class BadJSON(Exception):
    pass


class UnsupportedMediaType415(Exception):
    pass


def error_response(status, code, message, details=None):
    body = {"error": {"code": code, "message": message}}
    if details:
        body["error"]["details"] = details
    return jsonify(body), status


def create_app():
    app = Flask(__name__)
    app.json.sort_keys = False

    # ---- load everything once, at start-up
    state = {"model_loaded": False, "explainer_loaded": False, "error": None}
    try:
        load_pipeline()
        load_metadata()
        state["model_loaded"] = True
        get_explainer()
        state["explainer_loaded"] = True
    except Exception as exc:  # keep the API up so /health can report the problem
        state["error"] = f"{type(exc).__name__}: {exc}"
        log.error("Model loading failed: %s", state["error"])

    def require_model():
        if not (state["model_loaded"] and state["explainer_loaded"]):
            return error_response(503, "model_unavailable",
                                  "Model is not loaded. Run the training scripts first.",
                                  [{"field": "server", "message": state["error"] or "unknown"}])
        return None

    def read_json_body():
        if not request.is_json:
            raise UnsupportedMediaType415()
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            raise BadJSON()
        return data

    def common(clean, ignored, warnings, body):
        return {
            "reference_id": body.get("reference_id"),
            "model_name": config.MODEL_NAME,
            "model_version": config.MODEL_VERSION,
            "ignored_fields": ignored,
            "input_warnings": warnings,
        }

    # ------------------------------------------------------------ routes
    @app.get("/health")
    def health():
        ok = state["model_loaded"] and state["explainer_loaded"]
        body = {
            "status": "ok" if ok else "degraded",
            "model_loaded": state["model_loaded"],
            "explainer_loaded": state["explainer_loaded"],
            "model_name": config.MODEL_NAME,
            "model_version": config.MODEL_VERSION,
            "n_features": len(config.FEATURE_COLUMNS),
            "risk_thresholds": config.RISK_THRESHOLDS,
            "decision_threshold": config.DECISION_THRESHOLD,
        }
        if state["model_loaded"]:
            body["trained_at_utc"] = load_metadata()["trained_at_utc"]
        if state["error"]:
            body["error"] = state["error"]
        return jsonify(body), (200 if ok else 503)

    @app.post("/predict-risk")
    def predict_risk_route():
        unavailable = require_model()
        if unavailable:
            return unavailable
        body = read_json_body()
        clean, ignored, warnings = validate_features(body.get("features"))
        result = predict_risk(clean)
        return jsonify({**result, **common(clean, ignored, warnings, body),
                        "decision_threshold": config.DECISION_THRESHOLD,
                        "risk_thresholds": config.RISK_THRESHOLDS,
                        "disclaimer": config.DISCLAIMER})

    @app.post("/explain-risk")
    def explain_risk_route():
        unavailable = require_model()
        if unavailable:
            return unavailable
        body = read_json_body()
        clean, ignored, warnings = validate_features(body.get("features"))
        top_n = body.get("top_n", 3)
        if isinstance(top_n, bool) or not isinstance(top_n, int) or not 1 <= top_n <= 7:
            raise ValidationError([{"field": "top_n",
                                    "message": "must be an integer between 1 and 7"}])
        result = explain_record(clean, top_n=top_n)
        return jsonify({**result["prediction"], **common(clean, ignored, warnings, body),
                        "explanation": result["explanation"],
                        "disclaimer": config.DISCLAIMER})

    @app.post("/counterfactual")
    def counterfactual_route():
        unavailable = require_model()
        if unavailable:
            return unavailable
        body = read_json_body()
        result = counterfactual(body.get("features"), changes=body.get("changes"))
        return jsonify({**result, "reference_id": body.get("reference_id"),
                        "model_name": config.MODEL_NAME,
                        "model_version": config.MODEL_VERSION,
                        "disclaimer": config.DISCLAIMER})

    # ---------------------------------------------------- error handling
    @app.errorhandler(ValidationError)
    def on_validation(e):
        return error_response(422, "validation_error",
                              "One or more inputs are invalid.", e.errors)

    @app.errorhandler(BadJSON)
    def on_bad_json(e):
        return error_response(400, "invalid_json",
                              "Request body must be a valid JSON object.")

    @app.errorhandler(UnsupportedMediaType415)
    def on_415(e):
        return error_response(415, "unsupported_media_type",
                              "Send the request with header Content-Type: application/json.")

    @app.errorhandler(HTTPException)
    def on_http(e):
        return error_response(e.code, e.name.lower().replace(" ", "_"), e.description)

    @app.errorhandler(Exception)
    def on_unexpected(e):
        log.exception("Unhandled error")
        return error_response(500, "internal_error", "Unexpected server error.")

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host=os.environ.get("FLASK_HOST", "127.0.0.1"),
            port=int(os.environ.get("FLASK_PORT", "5000")), debug=False)
