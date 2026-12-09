import json
from datetime import datetime
from decimal import Decimal
from typing import Optional, List
from sqlalchemy.orm import Session
from ..models import Client, NotificationLog, IntegrationConfig


def _get_config(db: Session, key: str) -> Optional[IntegrationConfig]:
    return db.query(IntegrationConfig).filter(IntegrationConfig.key == key).first()


def send_email_notification(
    db: Session,
    client: Client,
    notification_type: str,
    subject: str,
    body: str,
) -> NotificationLog:
    cfg = _get_config(db, "email_provider")
    is_sandbox = True if not cfg else cfg.is_sandbox
    provider_name = "sandbox"
    if cfg:
        data = json.loads(cfg.config_json)
        provider_name = data.get("provider", "smtp")

    status = "sent_sandbox" if is_sandbox else "sent_live"
    provider_resp = json.dumps(
        {
            "mode": "sandbox" if is_sandbox else "live",
            "provider": provider_name,
            "message_id": f"sim-email-{int(datetime.utcnow().timestamp())}",
            "to": client.email,
        }
    )

    log = NotificationLog(
        client_id=client.id,
        channel="email",
        notification_type=notification_type,
        recipient=client.email,
        subject=subject,
        body=body,
        status=status,
        provider_response=provider_resp,
    )
    db.add(log)
    return log


def send_whatsapp_notification(
    db: Session,
    client: Client,
    notification_type: str,
    body: str,
) -> NotificationLog:
    cfg = _get_config(db, "whatsapp_provider")
    is_sandbox = True if not cfg else cfg.is_sandbox
    provider_name = "meta_cloud_api"
    if cfg:
        data = json.loads(cfg.config_json)
        provider_name = data.get("provider", "meta_cloud_api")

    status = "sent_sandbox" if is_sandbox else "sent_live"
    provider_resp = json.dumps(
        {
            "mode": "sandbox" if is_sandbox else "live",
            "provider": provider_name,
            "wamid": f"wamid.sandbox.{int(datetime.utcnow().timestamp())}",
            "to": client.whatsapp_phone,
        }
    )

    log = NotificationLog(
        client_id=client.id,
        channel="whatsapp",
        notification_type=notification_type,
        recipient=client.whatsapp_phone,
        subject=None,
        body=body,
        status=status,
        provider_response=provider_resp,
    )
    db.add(log)
    return log


def notify_low_credit_balance(db: Session, client: Client) -> List[NotificationLog]:
    subject = f"[Ecolab] Aviso: Saldo a favor por debajo del límite ({client.commercial_name})"
    body = (
        f"Estimado(a) {client.commercial_name},\n\n"
        f"Le informamos que su saldo a favor actual es de ${Decimal(client.credit_balance):,.2f} MXN, "
        f"el cual ha bajado de su límite configurado de ${Decimal(client.low_balance_threshold):,.2f} MXN.\n"
        f"Le sugerimos realizar un abono o recarga de anticipo para continuar aplicando descuentos automáticos "
        f"en sus próximos servicios de control de plagas.\n\n"
        f"Atentamente,\nEcolab Contabilidad México"
    )
    wa_body = (
        f"*Ecolab México - Aviso de Saldo a Favor*\n"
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

    subject = f"[Ecolab] {urgency} - {client.commercial_name}"
    body = (
        f"Estimado(a) {client.commercial_name} (RFC: {client.rfc}),\n\n"
        f"Detectamos un saldo vencido con antigüedad de {days_bucket}+ días por un monto de "
        f"${amount_overdue:,.2f} MXN (Saldo total por cobrar: ${Decimal(client.receivable_balance):,.2f} MXN).\n"
        f"Por favor realice su pago a la brevedad o comparta su comprobante.\n\n"
        f"Atentamente,\nEcolab Contabilidad y Cobranza"
    )
    wa_body = (
        f"*Ecolab Cobranza - {urgency}*\n"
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

        subject = f"[Ecolab] Estado de Cuenta Semanal - {client.commercial_name}"
        body = (
            f"Estimado(a) {client.commercial_name},\n\n"
            f"Resumen semanal de sus saldos vigentes en Ecolab:\n"
            f"- Saldo por cobrar (crédito utilizado): ${receivable:,.2f} MXN\n"
            f"- Saldo a favor disponible: ${credit_bal:,.2f} MXN\n"
            f"- Límite de crédito autorizado: ${Decimal(client.credit_limit):,.2f} MXN\n"
            f"- Días de crédito: {client.credit_days} días\n\n"
            f"Cualquier aclaración, responda a este correo.\n"
            f"Ecolab México"
        )
        wa_body = (
            f"*Ecolab - Resumen Semanal de Saldos*\n"
            f"Cliente: {client.commercial_name}\n"
            f"• Saldo por cobrar: *${receivable:,.2f} MXN*\n"
            f"• Saldo a favor: *${credit_bal:,.2f} MXN*\n"
            f"• Límite de crédito: ${Decimal(client.credit_limit):,.2f} MXN"
        )
        send_email_notification(db, client, "weekly_statement", subject, body)
        send_whatsapp_notification(db, client, "weekly_statement", wa_body)
        sent_count += 2
        details.append({"client_id": client.id, "client": client.commercial_name, "channels": ["email", "whatsapp"]})

    db.commit()
    return {
        "clients_notified": len(clients),
        "messages_dispatched": sent_count,
        "executed_at": datetime.utcnow().isoformat(),
        "details": details,
    }
