import json
import re
import smtplib
from datetime import datetime, timezone
from decimal import Decimal
from email.message import EmailMessage
from typing import Optional, List
import httpx
from sqlalchemy.orm import Session
from ..models import Client, NotificationLog, IntegrationConfig


def _get_config(db: Session, key: str) -> Optional[IntegrationConfig]:
    return db.query(IntegrationConfig).filter(IntegrationConfig.key == key).first()


def _deliver_email_live(data: dict, to_email: str, subject: str, body: str) -> tuple[str, dict]:
    provider = (data.get("provider") or "smtp").lower()
    from_email = (data.get("from_email") or "").strip()
    from_name = (data.get("from_name") or "Contabilidad & Cobranza").strip()
    api_key = (data.get("api_key") or "").strip()

    if not from_email:
        return "failed", {"error": "Falta configurar from_email en Ajustes > Correo."}

    if provider == "resend":
        if not api_key:
            return "failed", {"error": "Falta configurar api_key de Resend."}
        try:
            resp = httpx.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={"from": f"{from_name} <{from_email}>", "to": [to_email], "subject": subject, "text": body},
                timeout=12.0,
            )
            if resp.status_code in (200, 201):
                return "sent_live", {"provider": "resend", "response": resp.json()}
            return "failed", {"provider": "resend", "status_code": resp.status_code, "error": resp.text}
        except Exception as exc:
            return "failed", {"provider": "resend", "error": str(exc)}

    # Default: SMTP
    smtp_host = (data.get("smtp_host") or "").strip()
    smtp_port = int(data.get("smtp_port") or 587)
    smtp_user = (data.get("smtp_user") or from_email).strip()
    if not smtp_host or not api_key:
        return "failed", {"error": "Falta configurar smtp_host o api_key/password SMTP."}

    try:
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = f"{from_name} <{from_email}>"
        msg["To"] = to_email
        msg.set_content(body)

        with smtplib.SMTP(smtp_host, smtp_port, timeout=12) as server:
            server.ehlo()
            if smtp_port in (587, 25):
                server.starttls()
            server.login(smtp_user, api_key)
            server.send_message(msg)
        return "sent_live", {"provider": "smtp", "host": smtp_host, "to": to_email}
    except Exception as exc:
        return "failed", {"provider": "smtp", "error": str(exc)}


def _deliver_whatsapp_live(data: dict, to_phone: str, body: str) -> tuple[str, dict]:
    provider = (data.get("provider") or "meta_cloud_api").lower()
    clean_phone = re.sub(r"[^\d]", "", to_phone or "")
    if len(clean_phone) < 10:
        return "failed", {"error": f"Número de WhatsApp inválido: {to_phone}"}

    if provider == "meta_cloud_api":
        phone_number_id = (data.get("phone_number_id") or "").strip()
        access_token = (data.get("access_token") or "").strip()
        if not phone_number_id or not access_token:
            return "failed", {"error": "Falta phone_number_id o access_token de Meta Cloud API."}

        url = f"https://graph.facebook.com/v21.0/{phone_number_id}/messages"
        payload = {
            "messaging_product": "whatsapp",
            "to": clean_phone,
            "type": "text",
            "text": {"preview_url": False, "body": body},
        }
        try:
            resp = httpx.post(
                url,
                headers={"Authorization": f"Bearer {access_token}", "Content-Type": "application/json"},
                json=payload,
                timeout=12.0,
            )
            if resp.status_code in (200, 201):
                return "sent_live", {"provider": "meta_cloud_api", "response": resp.json()}
            return "failed", {"provider": "meta_cloud_api", "status_code": resp.status_code, "error": resp.text}
        except Exception as exc:
            return "failed", {"provider": "meta_cloud_api", "error": str(exc)}

    return "failed", {"error": f"Proveedor WhatsApp no soportado: {provider}"}


def send_email_notification(
    db: Session,
    client: Optional[Client],
    notification_type: str,
    subject: str,
    body: str,
    override_recipient: Optional[str] = None,
) -> NotificationLog:
    cfg = _get_config(db, "email_provider")
    is_sandbox = True if not cfg else cfg.is_sandbox
    data = json.loads(cfg.config_json) if cfg else {}
    provider_name = data.get("provider", "smtp")
    recipient = override_recipient or (client.email if client else "")

    if is_sandbox:
        status = "sent_sandbox"
        resp_obj = {
            "mode": "sandbox",
            "provider": provider_name,
            "message_id": f"sim-email-{int(datetime.now(timezone.utc).timestamp())}",
            "to": recipient,
        }
    else:
        status, resp_obj = _deliver_email_live(data, recipient, subject, body)

    log = NotificationLog(
        client_id=client.id if client else 0,
        channel="email",
        notification_type=notification_type,
        recipient=recipient,
        subject=subject,
        body=body,
        status=status,
        provider_response=json.dumps(resp_obj, ensure_ascii=False),
    )
    if client:
        db.add(log)
    return log


def send_whatsapp_notification(
    db: Session,
    client: Optional[Client],
    notification_type: str,
    body: str,
    override_recipient: Optional[str] = None,
) -> NotificationLog:
    cfg = _get_config(db, "whatsapp_provider")
    is_sandbox = True if not cfg else cfg.is_sandbox
    data = json.loads(cfg.config_json) if cfg else {}
    provider_name = data.get("provider", "meta_cloud_api")
    recipient = override_recipient or (client.whatsapp_phone if client else "")

    if is_sandbox:
        status = "sent_sandbox"
        resp_obj = {
            "mode": "sandbox",
            "provider": provider_name,
            "wamid": f"wamid.sandbox.{int(datetime.now(timezone.utc).timestamp())}",
            "to": recipient,
        }
    else:
        status, resp_obj = _deliver_whatsapp_live(data, recipient, body)

    log = NotificationLog(
        client_id=client.id if client else 0,
        channel="whatsapp",
        notification_type=notification_type,
        recipient=recipient,
        subject=None,
        body=body,
        status=status,
        provider_response=json.dumps(resp_obj, ensure_ascii=False),
    )
    if client:
        db.add(log)
    return log


def verify_and_test_channels(
    db: Session,
    test_email: Optional[str] = None,
    test_whatsapp: Optional[str] = None,
) -> dict:
    email_cfg = _get_config(db, "email_provider")
    wa_cfg = _get_config(db, "whatsapp_provider")
    email_data = json.loads(email_cfg.config_json) if email_cfg else {}
    wa_data = json.loads(wa_cfg.config_json) if wa_cfg else {}

    target_email = test_email or email_data.get("from_email") or "pruebas@dominio.local"
    target_wa = test_whatsapp or "+525500000000"

    email_log = send_email_notification(
        db,
        None,
        "diagnostic_test",
        "[Prueba de Verificación] Plataforma Contable & SAT",
        "Prueba de verificación de envío de correo electrónico desde el sistema de alarmas contables.",
        override_recipient=target_email,
    )
    wa_log = send_whatsapp_notification(
        db,
        None,
        "diagnostic_test",
        "*Prueba de Verificación - Contabilidad*\nConexión de alertas WhatsApp verificada correctamente.",
        override_recipient=target_wa,
    )

    return {
        "email": {
            "mode": "sandbox" if (not email_cfg or email_cfg.is_sandbox) else "live",
            "recipient": target_email,
            "status": email_log.status,
            "detail": json.loads(email_log.provider_response or "{}"),
        },
        "whatsapp": {
            "mode": "sandbox" if (not wa_cfg or wa_cfg.is_sandbox) else "live",
            "recipient": target_wa,
            "status": wa_log.status,
            "detail": json.loads(wa_log.provider_response or "{}"),
        },
    }


def notify_low_credit_balance(db: Session, client: Client) -> List[NotificationLog]:
    subject = f"[Contabilidad] Aviso: Saldo a favor por debajo del límite ({client.commercial_name})"
    body = (
        f"Estimado(a) {client.commercial_name},\n\n"
        f"Le informamos que su saldo a favor actual es de ${Decimal(client.credit_balance):,.2f} MXN, "
        f"el cual ha bajado de su límite configurado de ${Decimal(client.low_balance_threshold):,.2f} MXN.\n"
        f"Le sugerimos realizar un abono o recarga de anticipo para continuar aplicando descuentos automáticos "
        f"en sus próximos servicios.\n\n"
        f"Atentamente,\nÁrea de Contabilidad y Cobranza"
    )
    wa_body = (
        f"*Aviso de Saldo a Favor Bajo Límite*\n"
        f"Cliente: {client.commercial_name}\n"
        f"Saldo a favor actual: *${Decimal(client.credit_balance):,.2f} MXN*\n"
        f"Límite configurado: ${Decimal(client.low_balance_threshold):,.2f} MXN\n"
        f"Su saldo ha bajado del límite establecido. Por favor considere recargar su anticipo."
    )
    e_log = send_email_notification(db, client, "low_balance", subject, body)
    w_log = send_whatsapp_notification(db, client, "low_balance", wa_body)
    return [e_log, w_log]


def notify_overdue_balance(
    db: Session,
    client: Client,
    days_bucket: int,
    amount_overdue: Decimal,
) -> List[NotificationLog]:
    notif_type = f"overdue_{days_bucket}"
    urgency = {
        15: "Recordatorio de Pago (15 días vencido)",
        30: "Aviso Formal de Saldo Vencido (30 días)",
        45: "ALERTA CRÍTICA: Saldo Vencido 45+ días",
    }.get(days_bucket, f"Saldo Vencido ({days_bucket} días)")

    subject = f"[Contabilidad] {urgency} - {client.commercial_name}"
    body = (
        f"Estimado(a) {client.commercial_name} (RFC: {client.rfc}),\n\n"
        f"Detectamos un saldo vencido con antigüedad de {days_bucket}+ días por un monto de "
        f"${amount_overdue:,.2f} MXN (Saldo total por cobrar: ${Decimal(client.receivable_balance):,.2f} MXN).\n"
        f"Por favor realice su pago a la brevedad o comparta su comprobante.\n\n"
        f"Atentamente,\nÁrea de Contabilidad y Cobranza"
    )
    wa_body = (
        f"*Cobranza - {urgency}*\n"
        f"Cliente: {client.commercial_name}\n"
        f"Monto vencido ({days_bucket}+ días): *${amount_overdue:,.2f} MXN*\n"
        f"Saldo total por cobrar: ${Decimal(client.receivable_balance):,.2f} MXN\n"
        f"Agradecemos su pronto pago."
    )
    e_log = send_email_notification(db, client, notif_type, subject, body)
    w_log = send_whatsapp_notification(db, client, notif_type, wa_body)
    return [e_log, w_log]


def run_weekly_statements(db: Session) -> dict:
    clients = db.query(Client).filter(Client.is_active == True).all()
    sent_count = 0
    details = []

    for client in clients:
        receivable = Decimal(client.receivable_balance)
        credit_bal = Decimal(client.credit_balance)

        subject = f"[Contabilidad] Estado de Cuenta Semanal - {client.commercial_name}"
        body = (
            f"Estimado(a) {client.commercial_name},\n\n"
            f"Resumen semanal de sus saldos vigentes:\n"
            f"- Saldo por cobrar (crédito utilizado): ${receivable:,.2f} MXN\n"
            f"- Saldo a favor disponible: ${credit_bal:,.2f} MXN\n"
            f"- Límite de crédito autorizado: ${Decimal(client.credit_limit):,.2f} MXN\n"
            f"- Días de crédito: {client.credit_days} días\n\n"
            f"Cualquier aclaración, responda a este correo.\n"
            f"Área de Contabilidad y Cobranza"
        )
        wa_body = (
            f"*Resumen Semanal de Saldos*\n"
            f"Cliente: {client.commercial_name}\n"
            f"• Saldo por cobrar: *${receivable:,.2f} MXN*\n"
            f"• Saldo a favor: *${credit_bal:,.2f} MXN*\n"
            f"• Límite de crédito: ${Decimal(client.credit_limit):,.2f} MXN"
        )
        e_log = send_email_notification(db, client, "weekly_statement", subject, body)
        w_log = send_whatsapp_notification(db, client, "weekly_statement", wa_body)
        sent_count += 2
        details.append({
            "client_id": client.id,
            "client": client.commercial_name,
            "email_status": e_log.status,
            "whatsapp_status": w_log.status,
        })

    db.commit()
    return {
        "clients_notified": len(clients),
        "messages_dispatched": sent_count,
        "executed_at": datetime.now(timezone.utc).isoformat(),
        "details": details,
    }
