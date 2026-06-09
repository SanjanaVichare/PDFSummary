import json
import os
from datetime import datetime, date
from pathlib import Path

# Limits
MAX_QUESTIONS = 50
MAX_UPLOADS = 10
ALERT_THRESHOLD = 0.9  # 90%

USAGE_FILE = Path(__file__).parent / "usage_data.json"
ALERT_EMAILS = ["sanjanastudys@gmail.com", "ssanjanavichare2128@gmail.com"]


def _load() -> dict:
    today = str(date.today())
    if USAGE_FILE.exists():
        data = json.loads(USAGE_FILE.read_text())
        if data.get("date") == today:
            return data
    # New day — reset
    return {"date": today, "questions": 0, "uploads": 0, "alerts_sent": []}


def _save(data: dict):
    USAGE_FILE.write_text(json.dumps(data, indent=2))


def get_usage() -> dict:
    data = _load()
    return {
        "date": data["date"],
        "questions": data["questions"],
        "uploads": data["uploads"],
        "max_questions": MAX_QUESTIONS,
        "max_uploads": MAX_UPLOADS,
        "questions_pct": round(data["questions"] / MAX_QUESTIONS * 100, 1),
        "uploads_pct": round(data["uploads"] / MAX_UPLOADS * 100, 1),
    }


def increment_questions() -> dict:
    data = _load()
    data["questions"] += 1
    _save(data)
    _check_and_alert(data)
    return get_usage()


def increment_uploads() -> dict:
    data = _load()
    data["uploads"] += 1
    _save(data)
    _check_and_alert(data)
    return get_usage()


def check_limit(kind: str) -> tuple[bool, str]:
    """Returns (is_over_limit, message)"""
    data = _load()
    if kind == "questions":
        if data["questions"] >= MAX_QUESTIONS:
            return True, f"Daily question limit reached ({MAX_QUESTIONS}/day). Resets at midnight."
    elif kind == "uploads":
        if data["uploads"] >= MAX_UPLOADS:
            return True, f"Daily upload limit reached ({MAX_UPLOADS} PDFs/day). Resets at midnight."
    return False, ""


def _check_and_alert(data: dict):
    """Send email alert if 90% threshold crossed (only once per metric per day)."""
    alerts = data.get("alerts_sent", [])

    q_pct = data["questions"] / MAX_QUESTIONS
    u_pct = data["uploads"] / MAX_UPLOADS

    if q_pct >= ALERT_THRESHOLD and "questions_90" not in alerts:
        _send_alert_email(
            subject="⚠️ PDF Q&A — Questions at 90% daily limit",
            body=f"Questions used today: {data['questions']}/{MAX_QUESTIONS} ({q_pct*100:.1f}%)\n"
                 f"Uploads used today: {data['uploads']}/{MAX_UPLOADS}\n"
                 f"Date: {data['date']}\n\n"
                 f"Questions will be blocked at {MAX_QUESTIONS}/day."
        )
        alerts.append("questions_90")

    if u_pct >= ALERT_THRESHOLD and "uploads_90" not in alerts:
        _send_alert_email(
            subject="⚠️ PDF Q&A — Uploads at 90% daily limit",
            body=f"Uploads used today: {data['uploads']}/{MAX_UPLOADS} ({u_pct*100:.1f}%)\n"
                 f"Questions used today: {data['questions']}/{MAX_QUESTIONS}\n"
                 f"Date: {data['date']}\n\n"
                 f"Uploads will be blocked at {MAX_UPLOADS}/day."
        )
        alerts.append("uploads_90")

    data["alerts_sent"] = alerts
    _save(data)


def _send_alert_email(subject: str, body: str):
    """Send via Gmail SMTP using app password."""
    import smtplib
    from email.mime.text import MIMEText

    sender = os.environ.get("ALERT_EMAIL_FROM")
    password = os.environ.get("ALERT_EMAIL_PASSWORD")

    if not sender or not password:
        print(f"[ALERT - no email configured] {subject}")
        print(body)
        return

    try:
        msg = MIMEText(body)
        msg["Subject"] = subject
        msg["From"] = sender
        msg["To"] = ", ".join(ALERT_EMAILS)

        with smtplib.SMTP_SSL("smtp.gmail.com", 465) as smtp:
            smtp.login(sender, password)
            smtp.sendmail(sender, ALERT_EMAILS, msg.as_string())
        print(f"[ALERT SENT] {subject}")
    except Exception as e:
        print(f"[ALERT EMAIL FAILED] {e}")