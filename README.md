# Ecolab México · Plataforma de Contabilidad y Facturación SAT (Fase 1)

Plataforma construida con **FastAPI + SQLAlchemy (SQLite/PostgreSQL)** y **React + TypeScript + Tailwind CSS**.

## Funcionalidades Implementadas (Fase 1: Contabilidad & SAT)
1. **Contabilidad Exacta (`Numeric(14, 2)` / `Decimal`)**:
   - Seguimiento por cliente de saldo por cobrar, límite de crédito, días de crédito y saldo a favor.
   - Libro mayor auditable (`ledger_entries`) por cada movimiento.
2. **Descuento Automático de Saldo a Favor**:
   - Al registrar un servicio de control de plagas, el sistema descuenta automáticamente del saldo a favor del cliente y aplica el remanente a cuenta por cobrar.
3. **Facturación Electrónica SAT (CFDI 4.0)**:
   - Emisión de facturas CFDI 4.0 desde servicios pendientes con generación de UUID, descarga de XML y cancelación con motivo SAT (`01`–`04`).
   - Configurado en modo Sandbox listo para conectar credenciales reales de PAC (Facturapi, Finkok, SW Sapien) y certificados CSD.
4. **Alarmas de Cobranza y Saldo Bajo**:
   - Segmentación y alertas automáticas de saldos vencidos a **15, 30 y 45+ días**.
   - Alerta automática cuando el **saldo a favor baja del límite configurado** por cliente, con envío por **Correo Electrónico** y **WhatsApp**.
5. **Envío Semanal de Saldos Vigentes**:
   - Ejecución y bitácora de estados de cuenta semanales enviados por Correo y WhatsApp.
6. **Dashboard Contable Ejecutivo**:
   - KPIs de cartera, vencimientos, saldos a favor en custodia, facturación CFDI y gráfica de antigüedad de saldos (*Aging*).

## Cómo ejecutar en local

### 1. Backend (FastAPI)
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```
La base de datos local `ecolab.db` se crea y se siembra automáticamente con datos de ejemplo al iniciar.

### 2. Frontend (React + Vite)
```powershell
cd frontend
npm run dev
```
Abrir en el navegador: `http://localhost:5173`
