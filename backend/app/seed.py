import json
from datetime import date, timedelta
from decimal import Decimal
from sqlalchemy.orm import Session
from .models import Client, IntegrationConfig
from .services.accounting import register_service_charge, evaluate_overdue_alerts
from .services.sat_cfdi import issue_cfdi_invoice


def seed_database(db: Session):
    # Seed default integration configs if missing
    if db.query(IntegrationConfig).count() == 0:
        configs = [
            IntegrationConfig(
                key="sat_pac",
                category="sat",
                is_sandbox=True,
                is_enabled=True,
                config_json=json.dumps({
                    "pac_provider": "sandbox",
                    "emitter_rfc": "ECO850101XYZ",
                    "emitter_name": "ECOLAB MEXICO S.A. DE C.V.",
                    "emitter_regime": "601",
                    "expedition_zip": "06600",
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
                    "template_low_balance": "ecolab_saldo_favor_bajo",
                    "template_weekly": "ecolab_estado_semanal",
                }),
            ),
            IntegrationConfig(
                key="email_provider",
                category="email",
                is_sandbox=True,
                is_enabled=True,
                config_json=json.dumps({
                    "provider": "smtp",
                    "from_email": "contabilidad@ecolab-mx.example.com",
                    "from_name": "Ecolab Contabilidad México",
                    "smtp_host": "smtp.sendgrid.net",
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

    if db.query(Client).count() > 0:
        return

    clients_data = [
        {
            "code": "CLI-001",
            "business_name": "HOTELERA DEL CARIBE S.A. DE C.V.",
            "commercial_name": "Hotel Grand Caribe Cancún",
            "rfc": "HCA980412AB1",
            "tax_regime": "601",
            "cfdi_use": "G03",
            "postal_code": "77500",
            "email": "cuentas@grandcaribe.mx",
            "whatsapp_phone": "+529981234567",
            "credit_limit": Decimal("120000.00"),
            "credit_days": 30,
            "credit_balance": Decimal("35000.00"),
            "low_balance_threshold": Decimal("10000.00"),
        },
        {
            "code": "CLI-002",
            "business_name": "ALIMENTOS INDUSTRIALES DEL NORTE S.A.",
            "commercial_name": "Planta Alimentos del Norte",
            "rfc": "AIN050821CD4",
            "tax_regime": "601",
            "cfdi_use": "G03",
            "postal_code": "64000",
            "email": "pagos@alimentosnorte.mx",
            "whatsapp_phone": "+528119876543",
            "credit_limit": Decimal("80000.00"),
            "credit_days": 15,
            "credit_balance": Decimal("4200.00"),
            "low_balance_threshold": Decimal("5000.00"),
        },
        {
            "code": "CLI-003",
            "business_name": "CADENA RESTAURANTERA BAJIO S.DE R.L.",
            "commercial_name": "Restaurantes El Bajío",
            "rfc": "CRB120115EF9",
            "tax_regime": "601",
            "cfdi_use": "G03",
            "postal_code": "37000",
            "email": "administracion@elbajio.mx",
            "whatsapp_phone": "+524775551234",
            "credit_limit": Decimal("60000.00"),
            "credit_days": 30,
            "credit_balance": Decimal("0.00"),
            "low_balance_threshold": Decimal("3000.00"),
        },
        {
            "code": "CLI-004",
            "business_name": "LOGISTICA Y BODEGAS PACIFICO S.A.",
            "commercial_name": "Bodegas Pacífico GDL",
            "rfc": "LBP100303GH2",
            "tax_regime": "601",
            "cfdi_use": "G03",
            "postal_code": "44100",
            "email": "finanzas@bodegaspacifico.mx",
            "whatsapp_phone": "+523334448899",
            "credit_limit": Decimal("95000.00"),
            "credit_days": 15,
            "credit_balance": Decimal("0.00"),
            "low_balance_threshold": Decimal("5000.00"),
        },
        {
            "code": "CLI-005",
            "business_name": "HOSPITALES INTEGRALES CENTRO S.C.",
            "commercial_name": "Hospital San Ángel CDMX",
            "rfc": "HIC180909JK7",
            "tax_regime": "601",
            "cfdi_use": "G03",
            "postal_code": "01000",
            "email": "tesoreria@hospitalsanangel.mx",
            "whatsapp_phone": "+525551112233",
            "credit_limit": Decimal("150000.00"),
            "credit_days": 30,
            "credit_balance": Decimal("18500.00"),
            "low_balance_threshold": Decimal("8000.00"),
        },
    ]

    created_clients = []
    for c_data in clients_data:
        c = Client(**c_data, receivable_balance=Decimal("0.00"))
        db.add(c)
        created_clients.append(c)
    db.commit()
    for c in created_clients:
        db.refresh(c)

    today = date.today()

    # 1. Hotel Grand Caribe: service covered by credit_balance (auto-deducted)
    s1 = register_service_charge(
        db,
        created_clients[0],
        "Control Integral de Plagas",
        "Fumigación mensual áreas de cocina, habitaciones y jardines",
        Decimal("12500.00"),
        service_date=today - timedelta(days=5),
    )
    issue_cfdi_invoice(db, created_clients[0], [s1], "03", "PUE", "G03")

    # 2. Alimentos del Norte: service partially covered by credit_balance -> triggers low balance alert!
    register_service_charge(
        db,
        created_clients[1],
        "Desratización y Termonebulización",
        "Control perimetral de roedores en silos y almacén de grano",
        Decimal("9800.00"),
        service_date=today - timedelta(days=34),  # 15d credit -> 19 days overdue!
    )

    # 3. Restaurantes El Bajío: 30+ days overdue
    register_service_charge(
        db,
        created_clients[2],
        "Fumigación Preventiva Sucursales",
        "Servicio trimestral 6 sucursales zona León",
        Decimal("16400.00"),
        service_date=today - timedelta(days=65),  # 30d credit -> 35 days overdue!
    )

    # 4. Bodegas Pacífico: 45+ days overdue (critical!)
    register_service_charge(
        db,
        created_clients[3],
        "Tratamiento Fitosanitario y Plagas",
        "Control de gorgojo y termita en nave industrial 4",
        Decimal("28500.00"),
        service_date=today - timedelta(days=68),  # 15d credit -> 53 days overdue!
    )

    # 5. Hospital San Ángel: current / vigente
    register_service_charge(
        db,
        created_clients[4],
        "Sanitización y Control Grado Hospitalario",
        "Desinfección de quirófanos y control de vectores",
        Decimal("14000.00"),
        service_date=today - timedelta(days=2),
    )

    # Evaluate 15 / 30 / 45 day overdue alerts
    evaluate_overdue_alerts(db, auto_notify=False)
