from datetime import date
from io import BytesIO

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from sqlalchemy.orm import Session, joinedload

from .. import models
from ..database import get_db

router = APIRouter(prefix="/export", tags=["exportar"])

XLSX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _build_workbook(headers: list[str], rows: list[list], sheet_title: str) -> Workbook:
    wb = Workbook()
    ws = wb.active
    ws.title = sheet_title

    ws.append(headers)
    header_font = Font(bold=True, color="FFFFFF")
    header_fill = PatternFill(start_color="2563EB", end_color="2563EB", fill_type="solid")
    for cell in ws[1]:
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal="center")

    for row in rows:
        ws.append(row)

    for i, header in enumerate(headers, start=1):
        col_values = [str(r[i - 1]) if r[i - 1] is not None else "" for r in rows]
        max_len = max([len(header)] + [len(v) for v in col_values])
        ws.column_dimensions[get_column_letter(i)].width = min(max_len + 4, 40)

    ws.freeze_panes = "A2"
    return wb


def _workbook_response(wb: Workbook, filename: str) -> StreamingResponse:
    buffer = BytesIO()
    wb.save(buffer)
    buffer.seek(0)
    return StreamingResponse(
        buffer,
        media_type=XLSX_MEDIA_TYPE,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/equipos")
def exportar_equipos(db: Session = Depends(get_db)):
    equipos = (
        db.query(models.Equipo)
        .options(
            joinedload(models.Equipo.asignaciones).joinedload(models.Asignacion.ingeniero)
        )
        .order_by(models.Equipo.codigo_empresa)
        .all()
    )

    headers = [
        "Código interno",
        "Tipo de instrumento",
        "Número serial",
        "Rango de medida",
        "Última calibración",
        "Próxima calibración",
        "Estado",
        "Asignado a",
        "Empresa / proyecto",
    ]
    rows = []
    for eq in equipos:
        actual = next((a for a in eq.asignaciones if a.fecha_devolucion is None), None)
        rows.append(
            [
                eq.codigo_empresa,
                eq.tipo_instrumento,
                eq.numero_serial,
                eq.rango_medida,
                eq.fecha_ultima_calibracion.isoformat() if eq.fecha_ultima_calibracion else None,
                eq.fecha_proxima_calibracion.isoformat() if eq.fecha_proxima_calibracion else None,
                "Asignado" if actual else "Disponible",
                actual.ingeniero.nombre if actual else None,
                actual.empresa_destino if actual else None,
            ]
        )

    wb = _build_workbook(headers, rows, "Inventario")
    return _workbook_response(wb, f"inventario_equipos_{date.today().isoformat()}.xlsx")


@router.get("/asignaciones")
def exportar_asignaciones(db: Session = Depends(get_db)):
    asignaciones = (
        db.query(models.Asignacion)
        .options(
            joinedload(models.Asignacion.equipo), joinedload(models.Asignacion.ingeniero)
        )
        .order_by(models.Asignacion.fecha_asignacion.desc())
        .all()
    )

    headers = [
        "Código equipo",
        "Tipo de instrumento",
        "Ingeniero",
        "Empresa / proyecto",
        "Fecha asignación",
        "Fecha devolución",
        "Estado",
    ]
    rows = [
        [
            a.equipo.codigo_empresa,
            a.equipo.tipo_instrumento,
            a.ingeniero.nombre,
            a.empresa_destino,
            a.fecha_asignacion.isoformat(),
            a.fecha_devolucion.isoformat() if a.fecha_devolucion else None,
            "Devuelto" if a.fecha_devolucion else "En curso",
        ]
        for a in asignaciones
    ]

    wb = _build_workbook(headers, rows, "Historial de préstamos")
    return _workbook_response(wb, f"historial_prestamos_{date.today().isoformat()}.xlsx")
