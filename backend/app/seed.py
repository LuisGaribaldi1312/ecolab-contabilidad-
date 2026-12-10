import json
from sqlalchemy.orm import Session
from .models import IntegrationConfig, GLAccount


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

    # Catálogo estructural de Plan de Cuentas (SAP FI-GL / Código Agrupador SAT)
    if db.query(GLAccount).count() == 0:
        accounts = [
            GLAccount(code="1020", name="Bancos Nacionales", account_type="Activo", normal_balance="debit", sat_grouping_code="102.01"),
            GLAccount(code="1050", name="Clientes Nacionales (Cuentas por Cobrar)", account_type="Activo", normal_balance="debit", sat_grouping_code="105.01"),
            GLAccount(code="1180", name="IVA Acreditable Pagado", account_type="Activo", normal_balance="debit", sat_grouping_code="118.01"),
            GLAccount(code="2010", name="Proveedores Nacionales (Cuentas por Pagar)", account_type="Pasivo", normal_balance="credit", sat_grouping_code="201.01"),
            GLAccount(code="2050", name="Anticipos de Clientes (Saldos a Favor)", account_type="Pasivo", normal_balance="credit", sat_grouping_code="206.01"),
            GLAccount(code="2080", name="IVA Trasladado no Cobrado", account_type="Pasivo", normal_balance="credit", sat_grouping_code="209.01"),
            GLAccount(code="2081", name="IVA Trasladado Cobrado", account_type="Pasivo", normal_balance="credit", sat_grouping_code="208.01"),
            GLAccount(code="3010", name="Capital Social", account_type="Capital", normal_balance="credit", sat_grouping_code="301.01"),
            GLAccount(code="4010", name="Ingresos por Servicios", account_type="Ingresos", normal_balance="credit", sat_grouping_code="401.01"),
            GLAccount(code="4020", name="Devoluciones y Descuentos sobre Ventas", account_type="Ingresos", normal_balance="debit", sat_grouping_code="402.01"),
            GLAccount(code="5010", name="Costo de Insumos y Operación", account_type="Costos", normal_balance="debit", sat_grouping_code="501.01"),
            GLAccount(code="6010", name="Gastos de Administración", account_type="Gastos", normal_balance="debit", sat_grouping_code="601.01"),
        ]
        db.add_all(accounts)
        db.commit()
