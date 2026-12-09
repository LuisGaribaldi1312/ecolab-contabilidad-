from typing import List
from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Client, ServiceCharge, InvoiceCFDI
from ..schemas import InvoiceCreateRequest, InvoiceCancelRequest, InvoiceCFDIOut
from ..services.sat_cfdi import issue_cfdi_invoice, cancel_cfdi_invoice

router = APIRouter(prefix="/api/invoices", tags=["Facturación SAT CFDI 4.0"])


@router.get("", response_model=List[InvoiceCFDIOut])
def list_invoices(db: Session = Depends(get_db)):
    return db.query(InvoiceCFDI).order_by(InvoiceCFDI.id.desc()).all()


@router.post("", response_model=InvoiceCFDIOut, status_code=201)
def create_invoice(payload: InvoiceCreateRequest, db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == payload.client_id).first()
    if not client:
        raise HTTPException(status_code=404, detail="Cliente no encontrado.")

    services = (
        db.query(ServiceCharge)
        .filter(ServiceCharge.id.in_(payload.service_ids))
        .all()
    )
    if len(services) != len(payload.service_ids):
        raise HTTPException(status_code=404, detail="Uno o más servicios no existen.")

    try:
        return issue_cfdi_invoice(
            db=db,
            client=client,
            services=services,
            payment_form=payload.payment_form,
            payment_method=payload.payment_method,
            cfdi_use=payload.cfdi_use or client.cfdi_use,
            serie=payload.serie,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/{invoice_id}/xml")
def download_invoice_xml(invoice_id: int, db: Session = Depends(get_db)):
    invoice = db.query(InvoiceCFDI).filter(InvoiceCFDI.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Factura no encontrada.")
    filename = f"CFDI_{invoice.serie}_{invoice.folio}_{invoice.uuid_sat[:8]}.xml"
    return Response(
        content=invoice.xml_content,
        media_type="application/xml",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/{invoice_id}/cancel", response_model=InvoiceCFDIOut)
def cancel_invoice(invoice_id: int, payload: InvoiceCancelRequest, db: Session = Depends(get_db)):
    invoice = db.query(InvoiceCFDI).filter(InvoiceCFDI.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Factura no encontrada.")
    try:
        return cancel_cfdi_invoice(db, invoice, payload.reason)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
