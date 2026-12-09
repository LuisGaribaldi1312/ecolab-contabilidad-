import json
import uuid
from datetime import datetime
from decimal import Decimal
from typing import List
from xml.sax.saxutils import escape
from sqlalchemy.orm import Session
from ..models import Client, ServiceCharge, InvoiceCFDI, IntegrationConfig, LedgerEntry, PaymentComplementREP
from .notifications import send_email_notification


def _get_sat_config(db: Session) -> dict:
    cfg = db.query(IntegrationConfig).filter(IntegrationConfig.key == "sat_pac").first()
    if cfg:
        data = json.loads(cfg.config_json)
        data["is_sandbox"] = cfg.is_sandbox
        return data
    return {
        "pac_provider": "sandbox",
        "emitter_rfc": "ECO850101XYZ",
        "emitter_name": "ECOLAB MEXICO S.A. DE C.V.",
        "emitter_regime": "601",
        "expedition_zip": "06600",
        "is_sandbox": True,
    }


def build_cfdi_40_xml(
    sat_cfg: dict,
    client: Client,
    services: List[ServiceCharge],
    serie: str,
    folio: str,
    uuid_sat: str,
    payment_form: str,
    payment_method: str,
    cfdi_use: str,
    subtotal: Decimal,
    tax_amount: Decimal,
    total: Decimal,
    issued_at: datetime,
) -> str:
    fecha_str = issued_at.strftime("%Y-%m-%dT%H:%M:%S")
    conceptos_xml = []
    for srv in services:
        s_sub = Decimal(srv.subtotal)
        s_tax = Decimal(srv.tax_amount)
        conceptos_xml.append(
            f'    <cfdi:Concepto ClaveProdServ="72102100" NoIdentificacion="{escape(srv.folio)}" '
            f'Cantidad="1" ClaveUnidad="E48" Unidad="Servicio" '
            f'Descripcion="{escape(srv.service_type + " - " + srv.description[:80])}" '
            f'ValorUnitario="{s_sub:.2f}" Importe="{s_sub:.2f}" ObjetoImp="02">\n'
            f'      <cfdi:Impuestos>\n'
            f'        <cfdi:Traslados>\n'
            f'          <cfdi:Traslado Base="{s_sub:.2f}" Impuesto="002" TipoFactor="Tasa" '
            f'TasaOCuota="0.160000" Importe="{s_tax:.2f}" />\n'
            f'        </cfdi:Traslados>\n'
            f'      </cfdi:Impuestos>\n'
            f'    </cfdi:Concepto>'
        )

    conceptos_block = "\n".join(conceptos_xml)
    pac_tag = "SANDBOX" if sat_cfg.get("is_sandbox", True) else sat_cfg.get("pac_provider", "PAC").upper()

    return f'''<?xml version="1.0" encoding="UTF-8"?>
<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xmlns:tfd="http://www.sat.gob.mx/TimbreFiscalDigital"
  xsi:schemaLocation="http://www.sat.gob.mx/cfd/4 http://www.sat.gob.mx/sitio_internet/cfd/4/cfdv40.xsd"
  Version="4.0"
  Serie="{escape(serie)}"
  Folio="{escape(folio)}"
  Fecha="{fecha_str}"
  FormaPago="{escape(payment_form)}"
  SubTotal="{subtotal:.2f}"
  Moneda="MXN"
  Total="{total:.2f}"
  TipoDeComprobante="I"
  Exportacion="01"
  MetodoPago="{escape(payment_method)}"
  LugarExpedicion="{escape(sat_cfg.get('expedition_zip', '06600'))}">
  <cfdi:Emisor Rfc="{escape(sat_cfg.get('emitter_rfc', 'ECO850101XYZ'))}"
    Nombre="{escape(sat_cfg.get('emitter_name', 'ECOLAB MEXICO S.A. DE C.V.'))}"
    RegimenFiscal="{escape(sat_cfg.get('emitter_regime', '601'))}" />
  <cfdi:Receptor Rfc="{escape(client.rfc)}"
    Nombre="{escape(client.business_name)}"
    DomicilioFiscalReceptor="{escape(client.postal_code)}"
    RegimenFiscalReceptor="{escape(client.tax_regime)}"
    UsoCFDI="{escape(cfdi_use)}" />
  <cfdi:Conceptos>
{conceptos_block}
  </cfdi:Conceptos>
  <cfdi:Impuestos TotalImpuestosTrasladados="{tax_amount:.2f}">
    <cfdi:Traslados>
      <cfdi:Traslado Base="{subtotal:.2f}" Impuesto="002" TipoFactor="Tasa" TasaOCuota="0.160000" Importe="{tax_amount:.2f}" />
    </cfdi:Traslados>
  </cfdi:Impuestos>
  <cfdi:Complemento>
    <tfd:TimbreFiscalDigital Version="1.1"
      UUID="{uuid_sat}"
      FechaTimbrado="{fecha_str}"
      RfcProvCertif="{pac_tag}010101AAA"
      SelloCFD="SIMULACION_SELLO_CFDI_ECOLAB_{uuid_sat[:8]}"
      NoCertificadoSAT="30001000000500003416"
      SelloSAT="SIMULACION_SELLO_SAT_{uuid_sat[-8:]}" />
  </cfdi:Complemento>
</cfdi:Comprobante>'''


def issue_cfdi_invoice(
    db: Session,
    client: Client,
    services: List[ServiceCharge],
    payment_form: str,
    payment_method: str,
    cfdi_use: str,
    serie: str = "ECO",
) -> InvoiceCFDI:
    if not services:
        raise ValueError("Debe seleccionar al menos un servicio para facturar.")
    for s in services:
        if s.client_id != client.id:
            raise ValueError(f"El servicio {s.folio} no pertenece al cliente seleccionado.")
        if s.invoiced:
            raise ValueError(f"El servicio {s.folio} ya fue facturado previamente.")

    sat_cfg = _get_sat_config(db)
    pac_provider = "sandbox" if sat_cfg.get("is_sandbox", True) else sat_cfg.get("pac_provider", "facturapi")

    subtotal = sum((Decimal(s.subtotal) for s in services), Decimal("0.00"))
    tax_amount = sum((Decimal(s.tax_amount) for s in services), Decimal("0.00"))
    total = sum((Decimal(s.total_amount) for s in services), Decimal("0.00"))

    next_num = (db.query(InvoiceCFDI).count() or 0) + 1001
    folio = str(next_num)
    uuid_sat = str(uuid.uuid4()).upper()
    issued_at = datetime.utcnow()

    xml_content = build_cfdi_40_xml(
        sat_cfg=sat_cfg,
        client=client,
        services=services,
        serie=serie,
        folio=folio,
        uuid_sat=uuid_sat,
        payment_form=payment_form,
        payment_method=payment_method,
        cfdi_use=cfdi_use or client.cfdi_use,
        subtotal=subtotal,
        tax_amount=tax_amount,
        total=total,
        issued_at=issued_at,
    )

    invoice = InvoiceCFDI(
        serie=serie,
        folio=folio,
        uuid_sat=uuid_sat,
        client_id=client.id,
        status="timbrada",
        payment_form=payment_form,
        payment_method=payment_method,
        cfdi_use=cfdi_use or client.cfdi_use,
        currency="MXN",
        subtotal=subtotal,
        tax_amount=tax_amount,
        total=total,
        xml_content=xml_content,
        pac_provider=pac_provider,
        issued_at=issued_at,
    )
    db.add(invoice)
    db.flush()

    for s in services:
        s.invoiced = True
        s.invoice_id = invoice.id

    ledger = LedgerEntry(
        client_id=client.id,
        entry_type="invoice_emit",
        reference=f"{serie}-{folio}",
        description=f"Timbrado CFDI 4.0 UUID {uuid_sat} por ${total:,.2f} MXN",
        debit=Decimal("0.00"),
        credit=Decimal("0.00"),
        credit_balance_delta=Decimal("0.00"),
        running_receivable=Decimal(client.receivable_balance),
        running_credit_balance=Decimal(client.credit_balance),
    )
    db.add(ledger)

    send_email_notification(
        db,
        client,
        "invoice_cfdi",
        f"[Ecolab] Factura CFDI 4.0 {serie}-{folio} (UUID: {uuid_sat[:8]}...)",
        f"Estimado(a) {client.commercial_name},\n\nAdjuntamos su factura CFDI 4.0 {serie}-{folio} "
        f"con UUID {uuid_sat} por un total de ${total:,.2f} MXN.\n\nEcolab México",
    )

    db.commit()
    db.refresh(invoice)
    return invoice


def cancel_cfdi_invoice(db: Session, invoice: InvoiceCFDI, reason: str) -> InvoiceCFDI:
    if invoice.status == "cancelada":
        raise ValueError("La factura ya se encuentra cancelada.")

    invoice.status = "cancelada"
    invoice.cancel_reason = reason
    invoice.cancelled_at = datetime.utcnow()

    for s in invoice.services:
        s.invoiced = False
        s.invoice_id = None

    db.commit()
    db.refresh(invoice)
    return invoice


def issue_rep_complement(
    db: Session,
    invoice: InvoiceCFDI,
    client: Client,
    amount_paid: Decimal,
    payment_form: str = "03",
) -> PaymentComplementREP:
    if invoice.status != "timbrada":
        raise ValueError("Solo se puede emitir REP 2.0 sobre facturas timbradas vigentes.")
    if invoice.payment_method != "PPD":
        raise ValueError("El Complemento de Pagos (REP 2.0) aplica únicamente para facturas con método PPD.")

    existing_reps = (
        db.query(PaymentComplementREP)
        .filter(PaymentComplementREP.invoice_id == invoice.id)
        .order_by(PaymentComplementREP.installment_number.asc())
        .all()
    )
    already_paid = sum((Decimal(r.amount_paid) for r in existing_reps), Decimal("0.00"))
    previous_balance = Decimal(invoice.total) - already_paid
    if previous_balance <= Decimal("0.00"):
        raise ValueError("La factura PPD ya se encuentra liquidada en su totalidad.")

    amt = Decimal(amount_paid).quantize(Decimal("0.01"))
    if amt > previous_balance:
        raise ValueError(f"El monto ({amt}) excede el saldo insoluto de la factura ({previous_balance}).")

    remaining = (previous_balance - amt).quantize(Decimal("0.01"))
    installment_num = len(existing_reps) + 1
    next_folio = str((db.query(PaymentComplementREP).count() or 0) + 5001)
    uuid_sat = str(uuid.uuid4()).upper()
    issued_at = datetime.utcnow()
    fecha_str = issued_at.strftime("%Y-%m-%dT%H:%M:%S")
    sat_cfg = _get_sat_config(db)

    xml_content = f'''<?xml version="1.0" encoding="UTF-8"?>
<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4"
  xmlns:pago20="http://www.sat.gob.mx/Pagos20"
  xmlns:tfd="http://www.sat.gob.mx/TimbreFiscalDigital"
  Version="4.0" Serie="REP" Folio="{next_folio}" Fecha="{fecha_str}"
  SubTotal="0" Moneda="XXX" Total="0" TipoDeComprobante="P" Exportacion="01"
  LugarExpedicion="{escape(sat_cfg.get('expedition_zip', '06600'))}">
  <cfdi:Emisor Rfc="{escape(sat_cfg.get('emitter_rfc', 'XAXX010101000'))}" Nombre="{escape(sat_cfg.get('emitter_name', 'EMISOR'))}" RegimenFiscal="{escape(sat_cfg.get('emitter_regime', '601'))}" />
  <cfdi:Receptor Rfc="{escape(client.rfc)}" Nombre="{escape(client.business_name)}" DomicilioFiscalReceptor="{escape(client.postal_code)}" RegimenFiscalReceptor="{escape(client.tax_regime)}" UsoCFDI="CP01" />
  <cfdi:Conceptos>
    <cfdi:Concepto ClaveProdServ="84111506" Cantidad="1" ClaveUnidad="ACT" Descripcion="Pago" ValorUnitario="0" Importe="0" ObjetoImp="01" />
  </cfdi:Conceptos>
  <cfdi:Complemento>
    <pago20:Pagos Version="2.0">
      <pago20:Totales MontoTotalPagos="{amt:.2f}" />
      <pago20:Pago FechaPago="{fecha_str}" FormaDePagoP="{escape(payment_form)}" MonedaP="MXN" TipoCambioP="1" Monto="{amt:.2f}">
        <pago20:DoctoRelacionado IdDocumento="{invoice.uuid_sat}" Serie="{invoice.serie}" Folio="{invoice.folio}" MonedaDR="MXN" EquivalenciaDR="1" NumParcialidad="{installment_num}" ImpSaldoAnt="{previous_balance:.2f}" ImpPagado="{amt:.2f}" ImpSaldoInsoluto="{remaining:.2f}" ObjetoImpDR="02" />
      </pago20:Pago>
    </pago20:Pagos>
    <tfd:TimbreFiscalDigital Version="1.1" UUID="{uuid_sat}" FechaTimbrado="{fecha_str}" />
  </cfdi:Complemento>
</cfdi:Comprobante>'''

    rep = PaymentComplementREP(
        serie="REP",
        folio=next_folio,
        uuid_sat=uuid_sat,
        invoice_id=invoice.id,
        client_id=client.id,
        payment_form=payment_form,
        installment_number=installment_num,
        previous_balance=previous_balance,
        amount_paid=amt,
        remaining_balance=remaining,
        xml_content=xml_content,
        issued_at=issued_at,
    )
    db.add(rep)
    db.commit()
    db.refresh(rep)
    return rep
