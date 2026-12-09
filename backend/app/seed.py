import json
from sqlalchemy.orm import Session
from .models import IntegrationConfig


def seed_database(db: Session):
    """
    Inicializa únicamente la configuración base de conectores en blanco (sin datos demo).
    La base de datos operativa (clientes, servicios, facturas, alertas) inicia en cero.
    """
    if db.query(IntegrationConfig).count() == 0:
        configs = [
            IntegrationConfig(
                key="sat_pac",
                category="sat",
                is_sandbox=True,
                is_enabled=True,
                config_json=json.dumps({
                    "pac_provider": "sandbox",
                    "emitter_rfc": "",
                    "emitter_name": "",
                    "emitter_regime": "601",
                    "expedition_zip": "",
                    "api_key": "",
                    "csd_cer_loaded": False,
                    "csd_key_loaded": False,
                }),
            ),
            IntegrationConfig(
                key="whatsapp_provider",
                category="whatsapp",
                is_sandbox=True,
                is_enabled=True,
                config_json=json.dumps({
                    "provider": "meta_cloud_api",
                    "phone_number_id": "",
                    "business_account_id": "",
                    "access_token": "",
                    "template_low_balance": "",
                    "template_weekly": "",
                }),
            ),
            IntegrationConfig(
                key="email_provider",
                category="email",
                is_sandbox=True,
                is_enabled=True,
                config_json=json.dumps({
                    "provider": "smtp",
                    "from_email": "",
                    "from_name": "Contabilidad & Facturación",
                    "smtp_host": "",
                    "smtp_port": 587,
                    "api_key": "",
                }),
            ),
            IntegrationConfig(
                key="weekly_schedule",
                category="schedule",
                is_sandbox=True,
                is_enabled=True,
                config_json=json.dumps({
                    "day_of_week": "Lunes",
                    "hour_local": "09:00",
                    "send_email": True,
                    "send_whatsapp": True,
                    "include_zero_balance": False,
                }),
            ),
        ]
        db.add_all(configs)
        db.commit()
