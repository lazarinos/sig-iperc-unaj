# SIG-IPERC UNAJ

**Sistema Integrado de Gestión de Seguridad y Salud en el Trabajo (SG-SST) y Matriz IPERC** diseñado a medida para la **Universidad Nacional de Juliaca (UNAJ)** bajo el enfoque del ciclo **PHVA (ISO 45001 / ISO 9001 / ISO 14001)** y la normativa peruana vigente (**Ley N.° 29783**, **D.S. 005-2012-TR** y **R.M. 050-2013-TR — Método 2**).

## Módulos Implementados
- **Panel Ejecutivo SIG (`/`)**: KPIs en tiempo real, validación y seguimiento ISO 45001 (monitoreo mensual, objetivos trimestrales con meta preventiva ≥ 30% y revisión semestral), Umbral Crítico 5×5 ($R \ge 15$), Mapa de Calor IPERC interactivo ($P = 4..12 \times S = 1..3$) y reducción de riesgo Inicial → Residual efectivo por facultad.
- **Estructura Institucional (`/estructura`)**: Árbol jerárquico precargado con las **3 Sedes** (La Capilla, Ayabacas, Santa Catalina), **Facultades y Órganos** (FCI, FPI, FGEE, DIGA/Bienestar), **10 Escuelas Profesionales** y **12 Ambientes/Laboratorios**, asociados estrictamente a **cargos institucionales (cero nombres propios explícitos)** y con **generador de Carteles QR imprimibles**.
- **Matriz IPERC Dual R.M. 050-2013-TR + ISO 45001 5×5 (`/iperc`)**: Motor determinista de dominio puro (SSOT) para $P = A+B+C+D$, $NR = P \times S$ y proyección cuantitativa 5×5 ($R = P_5 \times S_5$, umbral crítico $R \ge 15$), Catálogo Maestro de Peligros y Consecuencias Oficiales, Jerarquía de Controles de 5 niveles con referencias de efectividad, y **exportación oficial a Excel (`.xlsx`) de doble hoja (`R.M. 050-2013-TR` + `Línea Base SG-SST-DI-003`) y PDF**.
- **Acciones Correctivas y Preventivas — CAPA (`/capa`)**: Máquina de estados estricta (`Abierta → En Progreso → En Verificación → Cerrada`) bajo el principio **"Instalación ≠ Eficacia"**, con detección de vencimientos y verificación obligatoria del CSST.
- **Reportes Rápidos e Incidentes (`/reportes` y `/qr/[code]`)**: Bandeja unificada y página móvil QR para que estudiantes, docentes o técnicos reporten condiciones/actos subestándar en 30 segundos y consulten los EPP obligatorios del laboratorio.
- **Centro Documental SIG — DMS (`/documentos`)**: Control de información documentada (ISO 7.5) con niveles L1–L5 (RISST, Políticas, PETAR, PETS, Protocolos RC-SBQR).
- **Auditoría Transaccional (`/auditoria`)**: Bitácora inmutable de cada creación, aprobación y transición ejecutada en el sistema.

## Ejecución Local

```bash
npm install
npx prisma db push
npx tsx prisma/seed.ts
npm run dev
```

Abrir en el navegador: `http://localhost:3000`

## Pruebas Unitarias del Dominio

```bash
npx vitest run
```
