import { PrismaClient } from "@prisma/client";
import { evaluateIperc } from "../src/lib/iperc-engine";
import { hashPassword } from "../src/lib/auth";
import { computeSafetyIndices } from "../src/lib/safety-stats";
import {
  CSST_GOVERNANCE_DEFAULTS,
  INSTITUTIONAL_ACCOUNTS,
} from "../src/domain/institutional-identities";

const prisma = new PrismaClient();

async function main() {
  console.log("Limpiando base de datos SIG-IPERC UNAJ...");
  await prisma.auditLog.deleteMany();
  await prisma.inspection.deleteMany();
  await prisma.trainingSession.deleteMany();
  await prisma.legalRequirement.deleteMany();
  await prisma.csstMeeting.deleteMany();
  await prisma.monthlySafetyStat.deleteMany();
  await prisma.capaAction.deleteMany();
  await prisma.incidentReport.deleteMany();
  await prisma.ipercRecord.deleteMany();
  await prisma.sigDocument.deleteMany();
  await prisma.environment.deleteMany();
  await prisma.school.deleteMany();
  await prisma.faculty.deleteMany();
  await prisma.campus.deleteMany();
  await prisma.sequence.deleteMany();
  await prisma.user.deleteMany();

  console.log("Creando cuentas institucionales por cargo (SSOT sin nombres personales)...");
  const seedPassword = process.env.SEED_DEFAULT_PASSWORD || "Unaj2026!";
  const createdUsers = await Promise.all(
    INSTITUTIONAL_ACCOUNTS.map((acc) =>
      prisma.user.create({
        data: {
          email: acc.email,
          name: acc.displayName,
          role: acc.role,
          roleLabel: acc.roleLabel,
          department: acc.department,
          passwordHash: hashPassword(seedPassword),
        },
      })
    )
  );
  const [userCsst, userJefeFci, userJefeFpi, userCalidad] = createdUsers;

  console.log("Creando Sedes UNAJ (La Capilla, Ayabacas, Santa Catalina)...");
  const [capilla, ayabacas, santaCatalina] = await Promise.all([
    prisma.campus.create({
      data: {
        code: "SEDE-CAP",
        name: "Sede La Capilla (Central)",
        address: "Av. Nueva Zelandia N° 631, Urb. La Capilla",
        district: "Juliaca, San Román",
        summary:
          "Sede administrativa central, Rectorado, DIGA, Comedor Universitario y laboratorios de cómputo.",
      },
    }),
    prisma.campus.create({
      data: {
        code: "SEDE-AYA",
        name: "Sede Ayabacas (Ciudad Universitaria)",
        address: "Carretera Juliaca – Azángaro, C.P. Ayabacas",
        district: "San Miguel, San Román",
        summary:
          "Ciudad Universitaria de ingenierías, laboratorios especializados, talleres industriales y módulos piloto.",
      },
    }),
    prisma.campus.create({
      data: {
        code: "SEDE-STC",
        name: "Sede Santa Catalina",
        address: "Av. Manco Cápac con Jr. Yahuar Huaca, Urb. Santa Catalina",
        district: "Juliaca, San Román",
        summary:
          "Instituto de Idiomas, CEPRE-UNAJ, apoyo logístico y unidad de transporte institucional.",
      },
    }),
  ]);

  console.log("Creando Facultades y Órganos de Soporte (ROF institucional por cargos)...");
  const [fci, fpi, fgee, bienestar, stcOps] = await Promise.all([
    prisma.faculty.create({
      data: {
        code: "FCI",
        name: "Facultad de Ciencias de la Ingeniería",
        dean: "Decanato FCI",
        campusId: ayabacas.id,
      },
    }),
    prisma.faculty.create({
      data: {
        code: "FPI",
        name: "Facultad de Ingeniería de Procesos Industriales",
        dean: "Decanato FPI",
        campusId: ayabacas.id,
      },
    }),
    prisma.faculty.create({
      data: {
        code: "FGEE",
        name: "Facultad de Gestión y Emprendimiento Empresarial",
        dean: "Decanato FGEE",
        campusId: capilla.id,
      },
    }),
    prisma.faculty.create({
      data: {
        code: "DIGA-BU",
        name: "Dirección General de Administración y Bienestar",
        dean: "Dirección General de Administración (DIGA)",
        campusId: capilla.id,
      },
    }),
    prisma.faculty.create({
      data: {
        code: "EXT-STC",
        name: "Centros de Producción, Idiomas y Transporte",
        dean: "Coordinación de Centros de Producción y Transporte",
        campusId: santaCatalina.id,
      },
    }),
  ]);

  console.log("Creando las 10 Escuelas Profesionales + Unidades Transversales...");
  const schools = await Promise.all([
    prisma.school.create({
      data: { code: "EP-IAF", name: "Ing. Ambiental y Forestal", director: "Dirección EP-IAF", facultyId: fci.id },
    }),
    prisma.school.create({
      data: { code: "EP-IER", name: "Ing. en Energías Renovables", director: "Dirección EP-IER", facultyId: fci.id },
    }),
    prisma.school.create({
      data: { code: "EP-ISS", name: "Ing. de Software y Sistemas", director: "Dirección EP-ISS", facultyId: fci.id },
    }),
    prisma.school.create({
      data: { code: "EP-IM", name: "Ing. Mecatrónica", director: "Dirección EP-IM", facultyId: fci.id },
    }),
    prisma.school.create({
      data: { code: "EP-IIA", name: "Ing. en Industrias Alimentarias", director: "Dirección EP-IIA", facultyId: fpi.id },
    }),
    prisma.school.create({
      data: { code: "EP-ITC", name: "Ing. Textil y de Confecciones", director: "Dirección EP-ITC", facultyId: fpi.id },
    }),
    prisma.school.create({
      data: { code: "EP-II", name: "Ing. Industrial", director: "Dirección EP-II", facultyId: fpi.id },
    }),
    prisma.school.create({
      data: { code: "EP-GPDS", name: "Gestión Pública y Desarrollo Social", director: "Dirección EP-GPDS", facultyId: fgee.id },
    }),
    prisma.school.create({
      data: { code: "EP-AEE", name: "Administración y Emprendimiento Empresarial", director: "Dirección EP-AEE", facultyId: fgee.id },
    }),
    prisma.school.create({
      data: { code: "EP-ECO", name: "Economía", director: "Dirección EP-ECO", facultyId: fgee.id },
    }),
    prisma.school.create({
      data: { code: "UN-COM", name: "Bienestar Universitario y Comedor", director: "Unidad de Bienestar Universitario", facultyId: bienestar.id },
    }),
    prisma.school.create({
      data: { code: "UN-TRN", name: "Unidad de Transporte e Instituto de Idiomas", director: "Unidad de Transporte Institucional", facultyId: stcOps.id },
    }),
  ]);

  const [
    epIaf,
    epIer,
    epIss,
    epIm,
    epIia,
    epItc,
    epIi,
    epGpds,
    epAee,
    epEco,
    unCom,
    unTrn,
  ] = schools;

  console.log("Creando los 12 Laboratorios, Talleres y Ambientes UNAJ (100% de escuelas cubiertas)...");
  const envs = await Promise.all([
    prisma.environment.create({
      data: {
        code: "LAB-AMB-01",
        name: "Laboratorio de Química y Biotecnología Ambiental",
        type: "LABORATORIO",
        building: "Pabellón FCI — Piso 2 (Ayabacas)",
        responsible: "Jefatura de Laboratorio FCI",
        capacity: 28,
        riskProfile: "Químico / Biológico (alcance RC-SBQR)",
        schoolId: epIaf.id,
      },
    }),
    prisma.environment.create({
      data: {
        code: "LAB-IER-01",
        name: "Módulo Piloto Fotovoltaico, Eólico y Sumaq Wasi",
        type: "TALLER",
        building: "Explanada Experimental — Ayabacas",
        responsible: "Coordinación Módulo Fotovoltaico (EP-IER)",
        capacity: 24,
        riskProfile: "Eléctrico / Altura / Radiación UV Altiplano",
        schoolId: epIer.id,
      },
    }),
    prisma.environment.create({
      data: {
        code: "LAB-MEC-01",
        name: "Taller de Mecatrónica, Robótica y Automatización",
        type: "TALLER",
        building: "Pabellón Ingenierías — Piso 1 (Ayabacas)",
        responsible: "Jefatura Taller de Mecatrónica (EP-IM)",
        capacity: 30,
        riskProfile: "Mecánico / Eléctrico / Soldadura",
        schoolId: epIm.id,
      },
    }),
    prisma.environment.create({
      data: {
        code: "LAB-SOFT-01",
        name: "Laboratorio de Cómputo Avanzado y Servidores",
        type: "COMPUTO",
        building: "Pabellón Académico B — Piso 3 (La Capilla)",
        responsible: "Administración Lab. Cómputo Avanzado (EP-ISS)",
        capacity: 36,
        riskProfile: "Ergonómico / Eléctrico baja tensión",
        schoolId: epIss.id,
      },
    }),
    prisma.environment.create({
      data: {
        code: "PLT-ALI-01",
        name: "Planta Piloto de Procesamiento de Alimentos (Lácteos y Granos)",
        type: "PLANTA_PILOTO",
        building: "Módulo Procesos Industriales — Ayabacas",
        responsible: "Jefatura Planta Piloto de Alimentos (EP-IIA)",
        capacity: 25,
        riskProfile: "Térmico / Vapor / Biológico (BPM)",
        schoolId: epIia.id,
      },
    }),
    prisma.environment.create({
      data: {
        code: "TAL-TEX-01",
        name: "Taller de Hilandería, Telares y Teñido de Fibra de Alpaca",
        type: "TALLER",
        building: "Pabellón FPI — Piso 1 (Ayabacas)",
        responsible: "Jefatura de Taller FPI",
        capacity: 26,
        riskProfile: "Mecánico (Atrapamiento) / Fibras / Ruido / Tintes",
        schoolId: epItc.id,
      },
    }),
    prisma.environment.create({
      data: {
        code: "LAB-IND-01",
        name: "Laboratorio de Procesos, Ergonomía y Manufactura",
        type: "LABORATORIO",
        building: "Pabellón FPI — Piso 2 (Ayabacas)",
        responsible: "Jefatura Lab. Procesos y Ergonomía (EP-II)",
        capacity: 30,
        riskProfile: "Mecánico / Ergonómico / Cargas",
        schoolId: epIi.id,
      },
    }),
    prisma.environment.create({
      data: {
        code: "AUL-GPDS-01",
        name: "Centro de Documentación y Aulas Gestión Pública",
        type: "AULA",
        building: "Pabellón FGEE — Piso 1 (La Capilla)",
        responsible: "Coordinación Académica EP-GPDS",
        capacity: 40,
        riskProfile: "Ergonómico / Psicosocial / Evacuación",
        schoolId: epGpds.id,
      },
    }),
    prisma.environment.create({
      data: {
        code: "LAB-FGEE-01",
        name: "Laboratorio de Simulación Empresarial y Cómputo",
        type: "COMPUTO",
        building: "Pabellón FGEE — Piso 2 (La Capilla)",
        responsible: "Coordinación Lab. Simulación Empresarial (EP-AEE)",
        capacity: 35,
        riskProfile: "Ergonómico / Locativo",
        schoolId: epAee.id,
      },
    }),
    prisma.environment.create({
      data: {
        code: "OF-ECO-01",
        name: "Aulas y Oficinas de Escuela de Economía",
        type: "OFICINA",
        building: "Pabellón Central — Piso 2 (La Capilla)",
        responsible: "Coordinación Académica EP-ECO",
        capacity: 40,
        riskProfile: "Ergonómico / Sismos / Tormentas Altiplano",
        schoolId: epEco.id,
      },
    }),
    prisma.environment.create({
      data: {
        code: "SRV-COM-01",
        name: "Comedor Universitario — Cocina Industrial y Almacén",
        type: "SERVICIO",
        building: "Pabellón Bienestar (La Capilla)",
        responsible: "Administración de Comedor Universitario",
        capacity: 18,
        riskProfile: "GLP / Incendio / Térmico / Cortes / BPM",
        schoolId: unCom.id,
      },
    }),
    prisma.environment.create({
      data: {
        code: "SRV-STC-01",
        name: "Unidad de Transporte Institucional y Garaje (Santa Catalina)",
        type: "SERVICIO",
        building: "Sede Santa Catalina — Patio Operativo",
        responsible: "Coordinación de Transporte Institucional",
        capacity: 12,
        riskProfile: "Vehicular intersedes / Mecánico / Carga",
        schoolId: unTrn.id,
      },
    }),
  ]);

  const [
    labAmb,
    labIer,
    labMec,
    labSoft,
    pltAli,
    talTex,
    labInd,
    aulGpds,
    labFgee,
    ofEco,
    srvCom,
    srvStc,
  ] = envs;

  console.log("Generando Matriz IPERC R.M. 050-2013-TR coherente (con Puesto de Trabajo y Riesgo Residual Real)...");
  const ipercSeeds = [
    {
      code: "IPERC-UNAJ-2026-001",
      environmentId: labAmb.id,
      jobPosition: "Docente / Técnico de Laboratorio de Química",
      vulnerableGroup: "Restricción de exposición directa a solventes para gestantes/lactantes (Ley 28048)",
      processName: "Prácticas de Análisis Fisicoquímico de Aguas",
      activity: "Preparación de soluciones ácidas y reactivos",
      task: "Trasvase y dilución de ácido sulfúrico y solventes orgánicos",
      condition: "RUTINARIA",
      hazardCode: "Q-01",
      hazardName: "Reactivos químicos corrosivos, ácidos, bases o solventes (Labs / Teñido)",
      hazardCategory: "QUIMICO",
      riskEvent: "Salpicadura química en ojos/piel o inhalación de vapores corrosivos",
      consequence: "Quemaduras químicas graves, daño ocular irreversible, intoxicación",
      legalRequirement: "Ley 29783 Art. 50 · D.S. 002-2020-TR · Reglamento RC-SBQR UNAJ",
      existingControls: "Hojas MSDS en archivador físico, mandil de laboratorio",
      init: { idxA: 3, idxB: 2, idxC: 2, idxD: 2, severity: 3 }, // P=9, S=3 => 27 INTOLERABLE
      ctrlElimination: "Sustituir ensayos de alta concentración por micro-escala cuando el sílabo lo permita",
      ctrlSubstitution: "Reemplazar solventes halogenados por reactivos de menor toxicidad",
      ctrlEngineering: "Mantenimiento certificado de campana extractora y ducha lavaojos operativa < 10 s",
      ctrlAdmin: "PETS-LAB-AMB-01 obligatorio, rotulado SGA 100% e inducción previa",
      ctrlEpp: "Lentes herméticos antisalpicadura, guantes de nitrilo largos y respirador gases ácidos",
      res: { idxA: 2, idxB: 1, idxC: 1, idxD: 2, severity: 2 }, // S baja a 2 SOLO por Sustitución real; P=6, S=2 => 12 MODERADO
      residualActive: false, // CAPA-2026-003 aún en verificación -> riesgo efectivo sigue siendo 27!
      status: "APROBADO",
      assessedBy: userJefeFci.name,
      assessedById: userJefeFci.id,
      approvedBy: `${userCsst.roleLabel} — ${userCsst.name}`,
      approvedById: userCsst.id,
    },
    {
      code: "IPERC-UNAJ-2026-002",
      environmentId: talTex.id,
      jobPosition: "Técnico de Taller Textil y Estudiantes en Práctica",
      vulnerableGroup: "Uso obligatorio de cofia y ropa ceñida para todo el alumnado",
      processName: "Tejeduría y Hilandería de Fibra de Alpaca",
      activity: "Operación de telares mecánicos y cardadora",
      task: "Alimentación manual de hilado y limpieza de rodillos",
      condition: "RUTINARIA",
      hazardCode: "S-04",
      hazardName: "Partes móviles de maquinaria (telares, tornos, prensas, brazos robóticos)",
      hazardCategory: "SEGURIDAD",
      riskEvent: "Atrapamiento de manos, mangas o cabello en rodillos en movimiento",
      consequence: "Amputaciones traumáticas, fracturas expuestas, aplastamiento",
      legalRequirement: "Ley 29783 · D.S. 005-2012-TR Art. 77 · R.M. 050-2013-TR",
      existingControls: "Supervisión del docente durante prácticas",
      init: { idxA: 3, idxB: 3, idxC: 2, idxD: 2, severity: 3 }, // P=10, S=3 => 30 INTOLERABLE
      ctrlElimination: "N/A",
      ctrlSubstitution: "N/A",
      ctrlEngineering: "Instalación de guardas acrílicas con microswitch de parada automática y botón seta",
      ctrlAdmin: "Bloqueo LOTO en limpieza/mantenimiento y prohibición de ropa suelta",
      ctrlEpp: "Mandil ceñido de algodón, cofia y calzado punta reforzada",
      res: { idxA: 2, idxB: 1, idxC: 1, idxD: 1, severity: 3 }, // Sin eliminación/sustitución, S=3 se mantiene! P=5, S=3 => 15 MODERADO
      residualActive: false, // CAPA-2026-001 en progreso
      status: "EN_REVISION",
      assessedBy: userJefeFpi.name,
      assessedById: userJefeFpi.id,
      approvedBy: null,
      approvedById: null,
    },
    {
      code: "IPERC-UNAJ-2026-003",
      environmentId: talTex.id,
      jobPosition: "Operador de Cardadora y Alumnos FPI",
      vulnerableGroup: "Atención especial a personal con asma o alergias respiratorias",
      processName: "Tejeduría y Hilandería de Fibra de Alpaca",
      activity: "Cardado y peinado de fibras textiles",
      task: "Procesamiento de lotes de fibra cruda en taller cerrado",
      condition: "RUTINARIA",
      hazardCode: "Q-02",
      hazardName: "Polvos orgánicos y fibras textiles (alpaca, lana, algodón)",
      hazardCategory: "QUIMICO",
      riskEvent: "Inhalación continua de material particulado y fibras en suspensión",
      consequence: "Rinitis alérgica, asma ocupacional, irritación bronquial",
      legalRequirement: "D.S. 015-2005-SA (Valores límite permisibles de agentes químicos)",
      existingControls: "Ventanas abiertas durante la jornada",
      init: { idxA: 3, idxB: 2, idxC: 2, idxD: 3, severity: 2 }, // P=10, S=2 => 20 IMPORTANTE
      ctrlElimination: "N/A",
      ctrlSubstitution: "N/A",
      ctrlEngineering: "Extractor localizado con filtro de mangas sobre cardadora",
      ctrlAdmin: "Limpieza húmeda / aspirado industrial (prohibido barrido en seco)",
      ctrlEpp: "Respirador N95 certificado NIOSH para todos los asistentes",
      res: { idxA: 2, idxB: 1, idxC: 1, idxD: 2, severity: 2 }, // S se mantiene en 2 -> P=6, S=2 => 12 MODERADO
      residualActive: true, // Controles verificados
      status: "APROBADO",
      assessedBy: userJefeFpi.name,
      assessedById: userJefeFpi.id,
      approvedBy: `${userCsst.roleLabel} — ${userCsst.name}`,
      approvedById: userCsst.id,
    },
    {
      code: "IPERC-UNAJ-2026-004",
      environmentId: srvCom.id,
      jobPosition: "Personal de Cocina Industrial (Comedor Universitario)",
      vulnerableGroup: "Rotación de tareas en calor extremo para gestantes",
      processName: "Preparación de Raciones — Comedor Universitario",
      activity: "Cocción industrial con línea de GLP",
      task: "Encendido y operación de cocinas industriales y calderos a gas",
      condition: "RUTINARIA",
      hazardCode: "S-08",
      hazardName: "Balones de GLP, líneas de gas o materiales inflamables (Comedor / Labs)",
      hazardCategory: "SEGURIDAD",
      riskEvent: "Fuga de GLP, deflagración o incendio en cocina industrial",
      consequence: "Quemaduras graves, asfixia, daño estructural severo",
      legalRequirement: "D.S. 027-94-EM · NTP 350.043-1 Extintores · Ley 29783",
      existingControls: "Extintores PQS instalados, ventilación natural",
      init: { idxA: 3, idxB: 2, idxC: 2, idxD: 3, severity: 3 }, // P=10, S=3 => 30 INTOLERABLE
      ctrlElimination: "N/A",
      ctrlSubstitution: "Migrar balones móviles a caseta externa ventilada con red de cobre certificada",
      ctrlEngineering: "Detector electrónico de fuga de GLP con electroválvula de corte automático y extintor Clase K",
      ctrlAdmin: "Prueba de hermeticidad semestral, check-list diario de válvulas y simulacro",
      ctrlEpp: "Delantal ignífugo/impermeable y calzado antideslizante",
      res: { idxA: 2, idxB: 1, idxC: 1, idxD: 2, severity: 2 }, // S=2 justificado por Sustitución (caseta externa) -> 12 MODERADO
      residualActive: false, // CAPA-2026-002 ABIERTA Y VENCIDA -> riesgo real sigue siendo 30 INTOLERABLE!
      status: "APROBADO",
      assessedBy: "Administración de Comedor Universitario",
      assessedById: null,
      approvedBy: `${userCsst.roleLabel} — ${userCsst.name}`,
      approvedById: userCsst.id,
    },
    {
      code: "IPERC-UNAJ-2026-005",
      environmentId: labIer.id,
      jobPosition: "Docente y Técnico de Mantenimiento Fotovoltaico",
      vulnerableGroup: "Prohibido trabajo en altura para personal con vértigo o sin aptitud médica",
      processName: "Mantenimiento de Módulos Fotovoltaicos y Sumaq Wasi",
      activity: "Instalación y medición de paneles solares en cubierta",
      task: "Alineación, cableado DC y limpieza de paneles a > 2.4 m de altura",
      condition: "NO_RUTINARIA",
      hazardCode: "S-02",
      hazardName: "Trabajo en altura (> 1.80 m) en techos o módulos solares",
      hazardCategory: "SEGURIDAD",
      riskEvent: "Caída a distinto nivel desde cubierta inclinada",
      consequence: "Politraumatismo severo, fracturas mayores, fatalidad",
      legalRequirement: "Ley 29783 · Norma G.050 Seguridad durante la Construcción",
      existingControls: "Escalera telescópica portátil",
      init: { idxA: 2, idxB: 3, idxC: 2, idxD: 1, severity: 3 }, // P=8, S=3 => 24 IMPORTANTE
      ctrlElimination: "Realizar prácticas demostrativas en bancos fotovoltaicos a nivel del piso",
      ctrlSubstitution: "Usar pértigas telescópicas para limpieza desde el suelo",
      ctrlEngineering: "Línea de vida certificada y puntos de anclaje estructurales",
      ctrlAdmin: "PETAR de Trabajo en Altura obligatorio y autorización previa del CSST",
      ctrlEpp: "Arnés de cuerpo completo con doble línea de vida y casco con barbiquejo",
      res: { idxA: 1, idxB: 1, idxC: 1, idxD: 1, severity: 2 }, // Eliminación/Sustitución reduce S a 2 -> 8 TOLERABLE
      residualActive: false, // CAPA-2026-005 abierta
      status: "APROBADO",
      assessedBy: "Coordinación Módulo Fotovoltaico (EP-IER)",
      assessedById: null,
      approvedBy: `${userCsst.roleLabel} — ${userCsst.name}`,
      approvedById: userCsst.id,
    },
    {
      code: "IPERC-UNAJ-2026-006",
      environmentId: labIer.id,
      jobPosition: "Estudiantes y Docentes en Práctica de Campo",
      vulnerableGroup: "Pausas de hidratación y sombra obligatoria",
      processName: "Prácticas de Campo en Módulos Exteriores (Ayabacas)",
      activity: "Medición de irradiancia solar y velocidad de viento",
      task: "Toma de datos en explanada abierta entre 10:00 y 15:00 h",
      condition: "RUTINARIA",
      hazardCode: "F-03",
      hazardName: "Radiación solar UV extrema (Altiplano — Juliaca 3,824 m s. n. m.)",
      hazardCategory: "FISICO",
      riskEvent: "Sobreexposición a índice UV extremo (> 11) en altura",
      consequence: "Quemaduras solares, queratitis actínica, lesiones dérmicas crónicas",
      legalRequirement: "Ley N° 30102 (Protección contra la radiación solar en Perú)",
      existingControls: "Recomendación verbal del docente",
      init: { idxA: 3, idxB: 2, idxC: 2, idxD: 2, severity: 2 }, // P=9, S=2 => 18 IMPORTANTE
      ctrlElimination: "N/A",
      ctrlSubstitution: "N/A",
      ctrlEngineering: "Instalar toldo con malla Raschel UV 90% en estación de lectura",
      ctrlAdmin: "Programar prácticas antes de 10:00 h o después de 15:00 h",
      ctrlEpp: "Bloqueador FPS 50+, sombrero de ala ancha y lentes UV400",
      res: { idxA: 2, idxB: 1, idxC: 1, idxD: 1, severity: 2 }, // S=2 mantenido -> P=5, S=2 => 10 MODERADO
      residualActive: true,
      status: "APROBADO",
      assessedBy: "Coordinación Módulo Fotovoltaico (EP-IER)",
      assessedById: null,
      approvedBy: `${userCsst.roleLabel} — ${userCsst.name}`,
      approvedById: userCsst.id,
    },
    {
      code: "IPERC-UNAJ-2026-007",
      environmentId: labMec.id,
      jobPosition: "Técnico de Mecatrónica y Estudiantes de Ingeniería",
      vulnerableGroup: "Restricción de acceso a personas con marcapasos cerca de inductores",
      processName: "Prototipado Mecatrónico y Soldadura Electrónica",
      activity: "Integración de tableros PLC, variadores y soldadura de chasis",
      task: "Pruebas de energización 220V/380V y soldadura eléctrica",
      condition: "RUTINARIA",
      hazardCode: "S-03",
      hazardName: "Tableros eléctricos, cables energizados o equipos sin puesta a tierra",
      hazardCategory: "SEGURIDAD",
      riskEvent: "Choque eléctrico o cortocircuito por arco eléctrico",
      consequence: "Electrocución, quemaduras de arco, paro cardiorrespiratorio",
      legalRequirement: "R.M. 111-2013-MEM/DM (RESESATE) · Código Nacional de Electricidad",
      existingControls: "Llaves termomagnéticas básicas en tablero principal",
      init: { idxA: 3, idxB: 2, idxC: 2, idxD: 2, severity: 3 }, // P=9, S=3 => 27 INTOLERABLE
      ctrlElimination: "Simulación previa en software antes de energizar tableros físicos",
      ctrlSubstitution: "Usar fuentes aisladas de 24V DC para prácticas de lógica de control",
      ctrlEngineering: "Interruptores diferenciales 30 mA por mesa y pozo a tierra < 5 Ω",
      ctrlAdmin: "PETS de energización supervisada y bloqueo LOTO",
      ctrlEpp: "Calzado dieléctrico, lentes de policarbonato y tapete aislante",
      res: { idxA: 2, idxB: 1, idxC: 1, idxD: 1, severity: 2 }, // Sustitución 24V DC -> S=2, P=5 => 10 MODERADO
      residualActive: false, // CAPA-2026-004 en verificación
      status: "APROBADO",
      assessedBy: "Jefatura Taller de Mecatrónica (EP-IM)",
      assessedById: null,
      approvedBy: `${userCsst.roleLabel} — ${userCsst.name}`,
      approvedById: userCsst.id,
    },
    {
      code: "IPERC-UNAJ-2026-008",
      environmentId: pltAli.id,
      jobPosition: "Ingeniero de Planta Piloto y Alumnos Alimentarias",
      vulnerableGroup: "Evitar exposición a vapor y pisos húmedos para gestantes",
      processName: "Procesamiento Piloto de Derivados Lácteos",
      activity: "Pasteurización y esterilización en marmita/autoclave",
      task: "Carga, monitoreo térmico y descarga de leche pasteurizada a 85 °C",
      condition: "RUTINARIA",
      hazardCode: "S-05",
      hazardName: "Superficies calientes, marmitas, autoclaves o vapor a presión",
      hazardCategory: "SEGURIDAD",
      riskEvent: "Contacto con superficies calientes o proyección de vapor/líquido hirviendo",
      consequence: "Quemaduras térmicas de segundo grado en manos, brazos y rostro",
      legalRequirement: "Ley 29783 · D.S. 007-98-SA (Reglamento BPM Alimentos)",
      existingControls: "Manómetro instalado en autoclave, mandil sanitario",
      init: { idxA: 2, idxB: 2, idxC: 2, idxD: 2, severity: 2 }, // P=8, S=2 => 16 MODERADO
      ctrlElimination: "N/A",
      ctrlSubstitution: "N/A",
      ctrlEngineering: "Aislamiento térmico en tuberías de vapor y calibración anual de válvula",
      ctrlAdmin: "PETS de operación de autoclave/marmita y señalización térmica",
      ctrlEpp: "Guantes térmicos impermeables, careta facial y botas antideslizantes",
      res: { idxA: 2, idxB: 1, idxC: 1, idxD: 2, severity: 2 }, // S=2 mantenido -> 12 MODERADO
      residualActive: true,
      status: "APROBADO",
      assessedBy: "Jefatura Planta Piloto de Alimentos (EP-IIA)",
      assessedById: null,
      approvedBy: `${userCsst.roleLabel} — ${userCsst.name}`,
      approvedById: userCsst.id,
    },
    {
      code: "IPERC-UNAJ-2026-009",
      environmentId: labSoft.id,
      jobPosition: "Docente y Estudiantes de Ingeniería de Software",
      vulnerableGroup: "Adecuación ergonómica para estudiantes con discapacidad motora",
      processName: "Sesiones de Programación y Desarrollo de Software",
      activity: "Trabajo continuo frente a computadoras (PVD)",
      task: "Codificación y laboratorio práctico de 4 horas continuas",
      condition: "RUTINARIA",
      hazardCode: "E-01",
      hazardName: "Posturas forzadas o sedestación prolongada frente a pantallas (PVD)",
      hazardCategory: "ERGONOMICO",
      riskEvent: "Sobrecarga postural cervical/lumbar y fatiga visual",
      consequence: "Cervicalgia, lumbalgia mecánica, síndrome de ojo seco",
      legalRequirement: "R.M. 375-2008-TR (Norma Básica de Ergonomía)",
      existingControls: "Mesas estándar de cómputo e iluminación LED",
      init: { idxA: 3, idxB: 2, idxC: 2, idxD: 3, severity: 1 }, // P=10, S=1 => 10 MODERADO
      ctrlElimination: "N/A",
      ctrlSubstitution: "N/A",
      ctrlEngineering: "Sillas ergonómicas con soporte lumbar y soportes regulables de monitor",
      ctrlAdmin: "Pausas activas obligatorias de 5 min cada 2 horas y guía postural",
      ctrlEpp: "N/A",
      res: { idxA: 3, idxB: 1, idxC: 1, idxD: 2, severity: 1 }, // P=7, S=1 => 7 TOLERABLE
      residualActive: true,
      status: "APROBADO",
      assessedBy: "Administración Lab. Cómputo Avanzado (EP-ISS)",
      assessedById: null,
      approvedBy: `${userCsst.roleLabel} — ${userCsst.name}`,
      approvedById: userCsst.id,
    },
    {
      code: "IPERC-UNAJ-2026-010",
      environmentId: labInd.id,
      jobPosition: "Técnico de Laboratorio Industrial",
      vulnerableGroup: "Límite de carga diferenciado R.M. 375-2008-TR (15 kg mujeres / 25 kg varones)",
      processName: "Estudio de Tiempos, Movimientos y Logística",
      activity: "Traslado de insumos y equipos de demostración",
      task: "Levantamiento y apilamiento manual de cajas y herramientas",
      condition: "NO_RUTINARIA",
      hazardCode: "E-02",
      hazardName: "Manipulación manual de cargas pesadas (insumos, equipos, sacos)",
      hazardCategory: "ERGONOMICO",
      riskEvent: "Sobreesfuerzo lumbar por levantamiento sin ayuda mecánica",
      consequence: "Lumbalgia aguda, distensión muscular, riesgo de hernia discal",
      legalRequirement: "R.M. 375-2008-TR Título III (Manipulación manual de cargas)",
      existingControls: "Ayuda entre dos personas para cajas pesadas",
      init: { idxA: 2, idxB: 2, idxC: 2, idxD: 2, severity: 2 }, // P=8, S=2 => 16 MODERADO
      ctrlElimination: "N/A",
      ctrlSubstitution: "Fraccionar insumos en presentaciones menores a 15 kg",
      ctrlEngineering: "Adquisición de 2 coches hidráulicos/carretillas plegables",
      ctrlAdmin: "Capacitación en técnica segura de levantamiento y señalización",
      ctrlEpp: "Guantes de agarre y calzado cerrado",
      res: { idxA: 2, idxB: 1, idxC: 1, idxD: 1, severity: 1 }, // Sustitución <15kg -> S=1, P=5 => 5 TOLERABLE
      residualActive: true,
      status: "APROBADO",
      assessedBy: "Jefatura Lab. Procesos y Ergonomía (EP-II)",
      assessedById: null,
      approvedBy: `${userCsst.roleLabel} — ${userCsst.name}`,
      approvedById: userCsst.id,
    },
    {
      code: "IPERC-UNAJ-2026-011",
      environmentId: aulGpds.id,
      jobPosition: "Docentes y Personal Administrativo (EP-GPDS)",
      vulnerableGroup: "Espacios accesibles para personas con movilidad reducida",
      processName: "Docencia y Atención Académica en Gestión Pública",
      activity: "Dictado de clases y atención en ventanilla de escuela",
      task: "Jornada continua de atención a estudiantes y carga documental",
      condition: "RUTINARIA",
      hazardCode: "P-01",
      hazardName: "Sobrecarga laboral, atención al público o alta presión académica/administrativa",
      hazardCategory: "PSICOSOCIAL",
      riskEvent: "Estrés ocupacional por picos de matrícula y atención estudiantil",
      consequence: "Fatiga mental, ansiedad, síndrome de desgaste profesional",
      legalRequirement: "Ley 29783 · R.M. 375-2008-TR (Riesgos Psicosociales)",
      existingControls: "Turnos de atención escalonados",
      init: { idxA: 2, idxB: 2, idxC: 2, idxD: 2, severity: 1 }, // P=8, S=1 => 8 TOLERABLE
      ctrlElimination: "N/A",
      ctrlSubstitution: "N/A",
      ctrlEngineering: "Sistema de tickets digitales de atención",
      ctrlAdmin: "Pausas activas, programación de turnos y apoyo psicológico",
      ctrlEpp: "N/A",
      res: { idxA: 2, idxB: 1, idxC: 1, idxD: 1, severity: 1 }, // P=5, S=1 => 5 TOLERABLE
      residualActive: true,
      status: "APROBADO",
      assessedBy: "Coordinación Académica EP-GPDS",
      assessedById: null,
      approvedBy: `${userCsst.roleLabel} — ${userCsst.name}`,
      approvedById: userCsst.id,
    },
    {
      code: "IPERC-UNAJ-2026-012",
      environmentId: labFgee.id,
      jobPosition: "Estudiantes y Técnico de Cómputo FGEE",
      vulnerableGroup: "Rampas y pasadizos libres de obstáculos",
      processName: "Prácticas de Simulación Financiera y Gestión",
      activity: "Atención en laboratorio y circulación interna",
      task: "Acceso y desplazamiento con cables de red/energía en piso",
      condition: "RUTINARIA",
      hazardCode: "S-01",
      hazardName: "Pisos resbaladizos, desnivelados o con obstáculos",
      hazardCategory: "SEGURIDAD",
      riskEvent: "Tropiezo con canaletas sueltas o caída en pisos húmedos",
      consequence: "Contusiones, esguince de tobillo",
      legalRequirement: "Ley 29783 · D.S. 005-2012-TR",
      existingControls: "Limpieza programada fuera de horario de clases",
      init: { idxA: 3, idxB: 1, idxC: 2, idxD: 2, severity: 1 }, // P=8, S=1 => 8 TOLERABLE
      ctrlElimination: "Retirar cables sueltos de pasadizos",
      ctrlSubstitution: "N/A",
      ctrlEngineering: "Canaletas metálicas de bajo perfil y cintas antideslizantes",
      ctrlAdmin: "Inspección mensual 5S y señalización de piso húmedo",
      ctrlEpp: "N/A",
      res: { idxA: 2, idxB: 1, idxC: 1, idxD: 1, severity: 1 }, // P=5, S=1 => 5 TOLERABLE
      residualActive: true,
      status: "APROBADO",
      assessedBy: "Coordinación Lab. Simulación Empresarial (EP-AEE)",
      assessedById: null,
      approvedBy: `${userCsst.roleLabel} — ${userCsst.name}`,
      approvedById: userCsst.id,
    },
    {
      code: "IPERC-UNAJ-2026-013",
      environmentId: ofEco.id,
      jobPosition: "Comunidad Universitaria — Pabellón Central",
      vulnerableGroup: "Brigadistas designados para evacuación asistida de personas con discapacidad",
      processName: "Actividades Académicas y Atención Administrativa",
      activity: "Evacuación ante sismos o granizadas intensas",
      task: "Desplazamiento de estudiantes por pasillos y escaleras del Pabellón Central",
      condition: "EMERGENCIA",
      hazardCode: "M-01",
      hazardName: "Sismos, granizadas intensas o tormentas eléctricas en el Altiplano",
      hazardCategory: "EMERGENCIA",
      riskEvent: "Aglomeración en salidas, caída de objetos o descarga atmosférica",
      consequence: "Contusiones múltiples, pánico colectivo, traumatismos",
      legalRequirement: "Ley 29664 SINAGERD · Ley 29783 · Directiva INDECI",
      existingControls: "Señalética básica de salida y zonas seguras",
      init: { idxA: 3, idxB: 2, idxC: 2, idxD: 1, severity: 2 }, // P=8, S=2 => 16 MODERADO
      ctrlElimination: "N/A",
      ctrlSubstitution: "N/A",
      ctrlEngineering: "Anclaje sísmico de estantes, luces de emergencia y pararrayos certificado",
      ctrlAdmin: "3 simulacros multipeligro anuales y brigadas por piso",
      ctrlEpp: "Botiquín y mochila de emergencia equipada",
      res: { idxA: 2, idxB: 1, idxC: 1, idxD: 1, severity: 2 }, // P=5, S=2 => 10 MODERADO
      residualActive: true,
      status: "APROBADO",
      assessedBy: "Coordinación Académica EP-ECO",
      assessedById: null,
      approvedBy: `${userCsst.roleLabel} — ${userCsst.name}`,
      approvedById: userCsst.id,
    },
    {
      code: "IPERC-UNAJ-2026-014",
      environmentId: srvStc.id,
      jobPosition: "Conductor de Bus Institucional (Sede Santa Catalina)",
      vulnerableGroup: "Control de fatiga/somnolencia y examen psicosensométrico vigente",
      processName: "Transporte Universitario de Estudiantes (La Capilla ↔ Ayabacas)",
      activity: "Conducción de buses institucionales en carretera Juliaca – Azángaro",
      task: "Traslado diario de delegaciones y estudiantes entre sedes",
      condition: "RUTINARIA",
      hazardCode: "S-09",
      hazardName: "Tránsito vehicular en carretera y operación de buses universitarios intersedes",
      hazardCategory: "SEGURIDAD",
      riskEvent: "Colisión vehicular, despiste o atropello en ruta La Capilla – Ayabacas",
      consequence: "Politraumatismo, fracturas graves, fatalidad",
      legalRequirement: "D.S. 016-2009-MTC · Ley 29783",
      existingControls: "Revisión técnica vehicular y SOAT vigente",
      init: { idxA: 3, idxB: 2, idxC: 2, idxD: 3, severity: 3 }, // P=10, S=3 => 30 INTOLERABLE
      ctrlElimination: "N/A",
      ctrlSubstitution: "N/A",
      ctrlEngineering: "Limitador de velocidad GPS, frenos ABS revisados y extintor vigente",
      ctrlAdmin: "Check-list pre-operacional diario y curso anual de manejo defensivo",
      ctrlEpp: "Cinturón de seguridad obligatorio en todos los asientos",
      res: { idxA: 2, idxB: 1, idxC: 1, idxD: 2, severity: 3 }, // S=3 mantenido -> P=6, S=3 => 18 IMPORTANTE (requiere vigilancia continua)
      residualActive: false,
      status: "OBSERVADO",
      assessedBy: "Coordinación de Transporte Institucional",
      assessedById: null,
      approvedBy: null,
      approvedById: null,
      reviewNote: "CSST solicita adjuntar programa de mantenimiento preventivo de frenos 2026 y check-list firmado.",
    },
  ];

  const createdIpercs = [];
  for (const item of ipercSeeds) {
    const initial = evaluateIperc(item.init);
    const residual = evaluateIperc(item.res);
    const rec = await prisma.ipercRecord.create({
      data: {
        code: item.code,
        period: "2026-II",
        environmentId: item.environmentId,
        jobPosition: item.jobPosition,
        vulnerableGroup: item.vulnerableGroup,
        processName: item.processName,
        activity: item.activity,
        task: item.task,
        condition: item.condition,
        hazardCode: item.hazardCode,
        hazardName: item.hazardName,
        hazardCategory: item.hazardCategory,
        riskEvent: item.riskEvent,
        consequence: item.consequence,
        legalRequirement: item.legalRequirement,
        existingControls: item.existingControls,
        idxA: initial.idxA,
        idxB: initial.idxB,
        idxC: initial.idxC,
        idxD: initial.idxD,
        probability: initial.probability,
        severity: initial.severity,
        riskScore: initial.riskScore,
        riskLevel: initial.riskLevel,
        isSignificant: initial.isSignificant,
        ctrlElimination: item.ctrlElimination,
        ctrlSubstitution: item.ctrlSubstitution,
        ctrlEngineering: item.ctrlEngineering,
        ctrlAdmin: item.ctrlAdmin,
        ctrlEpp: item.ctrlEpp,
        resIdxA: residual.idxA,
        resIdxB: residual.idxB,
        resIdxC: residual.idxC,
        resIdxD: residual.idxD,
        resProbability: residual.probability,
        resSeverity: residual.severity,
        resRiskScore: residual.riskScore,
        resRiskLevel: residual.riskLevel,
        residualActive: item.residualActive,
        status: item.status,
        assessedBy: item.assessedBy,
        assessedById: item.assessedById,
        approvedBy: item.approvedBy,
        approvedById: item.approvedById,
        approvedAt: item.approvedBy ? new Date("2026-11-18T10:30:00Z") : null,
        reviewNote: item.reviewNote ?? null,
      },
    });
    createdIpercs.push(rec);
  }

  console.log("Creando Reportes Rápidos (QR) e Incidentes...");
  const [inc1, inc2, inc3, inc4] = await Promise.all([
    prisma.incidentReport.create({
      data: {
        code: "REP-UNAJ-2026-001",
        environmentId: labAmb.id,
        type: "CONDICION_SUBESTANDAR",
        severity: "ALTA",
        title: "Baja presión en ducha lavaojos de emergencia",
        description:
          "Al realizar la prueba semanal previa a prácticas de química ambiental, el caudal del lavaojos resultó insuficiente para lavado ocular de 15 minutos.",
        immediateAction:
          "Se señalizó como 'En mantenimiento' y se habilitó botella lavaojos portátil temporal.",
        isAnonymous: false,
        reporterName: "Delegación Estudiantil FCI",
        reporterRole: "ESTUDIANTE",
        reporterEmail: "comunidad@unaj.edu.pe",
        sourceChannel: "QR_LABORATORIO",
        status: "EN_ACCION",
        rootCauseImmediate: "Válvula reguladora parcialmente obstruida por sarro.",
        rootCauseBasic: "Ausencia de mantenimiento preventivo semestral en red de agua de emergencia.",
      },
    }),
    prisma.incidentReport.create({
      data: {
        code: "REP-UNAJ-2026-002",
        environmentId: talTex.id,
        type: "CUASI_ACCIDENTE",
        severity: "CRITICA",
        title: "Manga de mandil rozó rodillo de cardadora sin guarda lateral",
        description:
          "Durante demostración de cardado de fibra de alpaca, la manga suelta de un mandil estuvo a centímetros de ser jalada por el engranaje lateral.",
        immediateAction:
          "El docente accionó la parada inmediata y suspendió el uso de la máquina hasta instalar guarda.",
        isAnonymous: true,
        reporterName: "Reporte Anónimo (Comunidad UNAJ)",
        reporterRole: "ESTUDIANTE",
        sourceChannel: "QR_LABORATORIO",
        status: "EN_ACCION",
        rootCauseImmediate: "Operación de maquinaria sin guarda lateral y prenda holgada.",
        rootCauseBasic: "Falta de enclavamiento de seguridad y verificación pre-uso antes de práctica.",
      },
    }),
    prisma.incidentReport.create({
      data: {
        code: "REP-UNAJ-2026-003",
        environmentId: srvCom.id,
        type: "CONDICION_SUBESTANDAR",
        severity: "ALTA",
        title: "Olor leve a GLP cerca de válvula de cocina N° 2",
        description:
          "Personal de cocina detectó olor intermitente a gas en la conexión flexible de la hornilla industrial N° 2 antes del turno almuerzo.",
        immediateAction:
          "Se cerró llave general de la línea 2 y se solicitó inspección técnica a DIGA.",
        isAnonymous: false,
        reporterName: "Personal Operativo de Comedor Universitario",
        reporterRole: "ADMINISTRATIVO",
        reporterEmail: "bienestar.sst@unaj.edu.pe",
        sourceChannel: "WEB",
        status: "EN_EVALUACION",
      },
    }),
    prisma.incidentReport.create({
      data: {
        code: "REP-UNAJ-2026-004",
        environmentId: labSoft.id,
        type: "CONDICION_SUBESTANDAR",
        severity: "BAJA",
        title: "Tapa de canaleta de piso desprendida en fila 3",
        description:
          "La canaleta plástica del pasillo central se levantó dejando cables de red expuestos con riesgo de tropiezo.",
        immediateAction: "Se colocó cinta amarilla de advertencia.",
        isAnonymous: false,
        reporterName: "Delegación Estudiantil EP-ISS",
        reporterRole: "ESTUDIANTE",
        reporterEmail: "soporte.sst@unaj.edu.pe",
        sourceChannel: "QR_LABORATORIO",
        status: "CERRADO",
        rootCauseImmediate: "Tapa plástica fracturada por tráfico intenso de sillas.",
        rootCauseBasic: "Especificación de material plástico inadecuada para piso de alto tránsito.",
        investigationNotes: "Se reemplazaron 14 m por canaleta metálica atornillada (CAPA-2026-006).",
        closedBy: `${userCsst.roleLabel} — ${userCsst.name}`,
        closedAt: new Date("2026-11-29T16:30:00Z"),
      },
    }),
  ]);

  console.log("Creando Acciones Correctivas y Preventivas (CAPA)...");
  await Promise.all([
    prisma.capaAction.create({
      data: {
        code: "CAPA-2026-001",
        title: "Instalar guarda acrílica con microswitch en cardadora textil",
        description:
          "Fabricar e instalar guarda fija con enclavamiento de seguridad en rodillos de cardadora y telar N° 1 del Taller Textil.",
        hierarchyLevel: "INGENIERIA",
        sourceType: "IPERC",
        priority: "CRITICA",
        responsible: "Jefatura de Taller FPI",
        dueDate: new Date("2026-12-20T23:59:00Z"),
        status: "EN_PROGRESO",
        progressNote: "Diseño de guarda aprobado por Mantenimiento; piezas metálicas en fabricación.",
        ipercRecordId: createdIpercs[1].id,
        incidentReportId: inc2.id,
      },
    }),
    prisma.capaAction.create({
      data: {
        code: "CAPA-2026-002",
        title: "Instalar detector de fugas GLP + electroválvula en Comedor",
        description:
          "Implementar sensor de GLP calibrado con corte automático y extintor Clase K en cocina industrial de Sede La Capilla.",
        hierarchyLevel: "INGENIERIA",
        sourceType: "IPERC",
        priority: "CRITICA",
        responsible: "Unidad de Mantenimiento e Infraestructura (DIGA)",
        dueDate: new Date("2026-12-05T23:59:00Z"), // Vencida
        status: "ABIERTA",
        ipercRecordId: createdIpercs[3].id,
        incidentReportId: inc3.id,
      },
    }),
    prisma.capaAction.create({
      data: {
        code: "CAPA-2026-003",
        title: "Restaurar presión y certificar ducha lavaojos de Lab. Ambiental",
        description:
          "Cambiar válvula reguladora de presión y verificar caudal continuo de 15 min conforme ANSI Z358.1.",
        hierarchyLevel: "INGENIERIA",
        sourceType: "INCIDENTE",
        priority: "ALTA",
        responsible: "Jefatura de Laboratorio FCI",
        dueDate: new Date("2026-12-18T23:59:00Z"),
        status: "EN_VERIFICACION",
        progressNote: "Se reemplazó válvula y boquillas aireadoras.",
        evidenceSummary:
          "Prueba hidráulica registrada con 12 L/min constantes durante 15 min y acta fotográfica adjunta.",
        submittedById: userJefeFci.id,
        ipercRecordId: createdIpercs[0].id,
        incidentReportId: inc1.id,
      },
    }),
    prisma.capaAction.create({
      data: {
        code: "CAPA-2026-004",
        title: "Instalar interruptores diferenciales 30 mA en mesas de Mecatrónica",
        description:
          "Adecuar 8 bancos de trabajo con protección diferencial independiente y certificar pozo a tierra del pabellón.",
        hierarchyLevel: "INGENIERIA",
        sourceType: "IPERC",
        priority: "CRITICA",
        responsible: "Jefatura Taller de Mecatrónica (FCI)",
        dueDate: new Date("2026-12-15T23:59:00Z"),
        status: "EN_VERIFICACION",
        progressNote: "Tableros secundarios instalados y probados con telurómetro.",
        evidenceSummary:
          "Certificado de pozo a tierra 3.2 Ohm y prueba de disparo diferencial < 25 ms en los 8 bancos.",
        submittedById: userJefeFci.id,
        ipercRecordId: createdIpercs[6].id,
      },
    }),
    prisma.capaAction.create({
      data: {
        code: "CAPA-2026-005",
        title: "Instalar línea de vida certificada en módulo fotovoltaico Ayabacas",
        description:
          "Colocar cable acerado de anclaje y elaborar PETAR específico de trabajos en altura para prácticas de Energías Renovables.",
        hierarchyLevel: "INGENIERIA",
        sourceType: "IPERC",
        priority: "ALTA",
        responsible: "Coordinación Módulo Fotovoltaico (FCI)",
        dueDate: new Date("2026-12-28T23:59:00Z"),
        status: "ABIERTA",
        ipercRecordId: createdIpercs[4].id,
      },
    }),
    prisma.capaAction.create({
      data: {
        code: "CAPA-2026-006",
        title: "Reemplazar canaletas de piso y señalizar pasillos Lab. Software",
        description:
          "Fijar canaletas de aluminio de bajo perfil en filas 1 a 4 del Laboratorio de Cómputo Avanzado.",
        hierarchyLevel: "INGENIERIA",
        sourceType: "INCIDENTE",
        priority: "MEDIA",
        responsible: "Oficina de Tecnologías de Información (OTI)",
        dueDate: new Date("2026-11-30T23:59:00Z"),
        status: "CERRADA",
        progressNote: "Canaletas metálicas instaladas con pernos expansivos.",
        evidenceSummary: "Reemplazo total de 14 m de canaleta y verificación de pasillos despejados.",
        submittedById: userJefeFci.id,
        verifiedBy: `${userCsst.roleLabel} — ${userCsst.name}`,
        verifiedById: userCsst.id,
        verifiedAt: new Date("2026-11-29T16:00:00Z"),
        effectivenessNote:
          "Verificado en inspección in situ el 29/11: superficie nivelada, cero cables expuestos y sin nuevos tropiezos.",
        incidentReportId: inc4.id,
      },
    }),
  ]);

  console.log("Creando Documentos Controlados SIG (DMS ISO 7.5)...");
  await Promise.all([
    prisma.sigDocument.create({
      data: {
        code: "UNAJ-SIG-POL-001-R02",
        title: "Política Integrada de Calidad, Medio Ambiente y Seguridad y Salud en el Trabajo",
        level: "L2_POLITICA",
        version: "R02",
        area: "Rectorado / Oficina de Gestión de la Calidad",
        isoClause: "ISO 45001:5.2 · ISO 9001:5.2 · ISO 14001:5.2 · Ley 29783",
        status: "VIGENTE",
        owner: userCalidad.name,
        approvedBy: "Consejo Universitario UNAJ",
        approvedAt: new Date("2026-03-10T10:00:00Z"),
        reviewDate: new Date("2027-06-30T00:00:00Z"),
        summary:
          "Compromiso institucional de la UNAJ con la prevención de lesiones, protección ambiental en el Altiplano y aseguramiento de las CBC SUNEDU.",
      },
    }),
    prisma.sigDocument.create({
      data: {
        code: "UNAJ-CSST-REG-001-R03",
        title: "Reglamento Interno de Seguridad y Salud en el Trabajo (RISST - UNAJ)",
        level: "L1_MANUAL",
        version: "R03",
        area: "Comité de Seguridad y Salud en el Trabajo (CSST)",
        isoClause: "Ley 29783 Art. 34 · D.S. 005-2012-TR Art. 74",
        status: "VIGENTE",
        owner: userCsst.name,
        approvedBy: "Resolución de Consejo Universitario",
        approvedAt: new Date("2026-04-01T10:00:00Z"),
        reviewDate: new Date("2027-03-15T00:00:00Z"),
        summary:
          "Establece derechos, obligaciones y estándares de SST para docentes, estudiantes, investigadores y personal administrativo en las 3 sedes.",
      },
    }),
    prisma.sigDocument.create({
      data: {
        code: "UNAJ-SBQR-PRO-002-R01",
        title: "Protocolo de Bioseguridad y Manejo de Reactivos Químicos en Laboratorios",
        level: "L4_PROTOCOLO_PETS",
        version: "R01",
        area: "Comité de Seguridad Biológica, Química y Radiológica (RC-SBQR)",
        isoClause: "ISO 45001:8.1 · ISO 14001:8.1 · D.L. 1278 Residuos",
        status: "VIGENTE",
        owner: userJefeFci.name,
        approvedBy: "Vicerrectorado de Investigación",
        approvedAt: new Date("2026-05-12T10:00:00Z"),
        reviewDate: new Date("2027-01-20T00:00:00Z"),
        summary:
          "Lineamientos obligatorios para rotulado SGA, almacenamiento compatible de reactivos, uso de campanas extractoras y segregación de residuos peligrosos.",
      },
    }),
    prisma.sigDocument.create({
      data: {
        code: "UNAJ-FPI-PETS-004-R01",
        title: "PETS Operación Segura de Telares, Cardadoras y Equipos de Teñido Textil",
        level: "L4_PROTOCOLO_PETS",
        version: "R01",
        area: "EP Ingeniería Textil y de Confecciones",
        isoClause: "ISO 45001:8.1.2 · R.M. 050-2013-TR",
        status: "EN_APROBACION",
        owner: userJefeFpi.name,
        approvedBy: null,
        reviewDate: new Date("2027-05-01T00:00:00Z"),
        summary:
          "Procedimiento escrito de trabajo seguro con bloqueo LOTO, verificación de guardas y uso obligatorio de respirador N95 frente a fibras.",
      },
    }),
    prisma.sigDocument.create({
      data: {
        code: "SG-SST-DI-003",
        title: "Formato de Identificación de Peligros, Evaluación de Riesgos y Medidas de Control — Línea Base",
        level: "L5_REGISTRO",
        version: "V00",
        area: "Sistema de Gestión de Seguridad y Salud en el Trabajo (SG-SST)",
        isoClause: "ISO 45001:6.1.2 / 8.1.2 · R.M. 050-2013-TR · D.S. 002-2020-TR",
        status: "VIGENTE",
        owner: userCsst.name,
        approvedBy: `${userCsst.roleLabel} — ${userCsst.name}`,
        approvedAt: new Date("2026-03-15T10:00:00Z"),
        reviewDate: new Date("2027-03-15T00:00:00Z"),
        summary:
          "Formato oficial institucional de línea base IPERC con evaluación cuantitativa P×S, jerarquía de 5 controles, reevaluación y acción de mejora por cargo responsable.",
      },
    }),
    prisma.sigDocument.create({
      data: {
        code: "UNAJ-FCI-PETAR-001-R01",
        title: "Procedimiento de Permisos Escritos para Trabajos de Alto Riesgo (PETAR)",
        level: "L3_PROCEDIMIENTO",
        version: "R01",
        area: "CSST / Facultad de Ciencias de la Ingeniería",
        isoClause: "ISO 45001:8.1 · Norma G.050 · RESESATE",
        status: "VIGENTE",
        owner: userCsst.name,
        approvedBy: `${userCsst.roleLabel} — ${userCsst.name}`,
        approvedAt: new Date("2026-06-01T10:00:00Z"),
        reviewDate: new Date("2027-04-10T00:00:00Z"),
        summary:
          "Regula la autorización obligatoria para trabajos en altura (módulos solares), trabajos eléctricos energizados (mecatrónica) y espacios confinados.",
      },
    }),
  ]);

  console.log("Creando Inspecciones Internas (R.M. 050-2013-TR)...");
  await Promise.all([
    prisma.inspection.create({
      data: {
        code: "INSP-2026-001",
        environmentId: labAmb.id,
        type: "BIOSEGURIDAD_RC_SBQR",
        inspectorName: userCsst.name,
        inspectorId: userCsst.id,
        inspectedAt: new Date("2026-11-22T09:30:00Z"),
        checklistJson: JSON.stringify([
          { item: "Campana extractora de gases operativa", status: "CONFORME" },
          { item: "Ducha de emergencia y lavaojos con caudal continuo", status: "NO_CONFORME", observation: "Baja presión en lavaojos; vinculada a CAPA-2026-003" },
          { item: "Reactivos rotulados según SGA y Hojas FDS accesibles", status: "CONFORME" },
          { item: "Almacenamiento compatible de ácidos y bases", status: "CONFORME" },
          { item: "Segregación de residuos peligrosos", status: "CONFORME" },
        ]),
        conformityPct: 80,
        findingsCount: 1,
        summary: "4/5 ítems conformes; hallazgo de presión en lavaojos en proceso de verificación.",
        status: "CON_HALLAZGOS",
      },
    }),
    prisma.inspection.create({
      data: {
        code: "INSP-2026-002",
        environmentId: srvCom.id,
        type: "EMERGENCIA",
        inspectorName: userCsst.name,
        inspectorId: userCsst.id,
        inspectedAt: new Date("2026-12-01T11:00:00Z"),
        checklistJson: JSON.stringify([
          { item: "Extintores con carga vigente y manómetro en verde", status: "CONFORME" },
          { item: "Luces de emergencia operativas", status: "CONFORME" },
          { item: "Rutas de evacuación libres", status: "CONFORME" },
          { item: "Botiquín abastecido", status: "CONFORME" },
          { item: "Detector de fuga de GLP con electroválvula", status: "NO_CONFORME", observation: "Pendiente instalación (CAPA-2026-002 vencida)" },
        ]),
        conformityPct: 80,
        findingsCount: 1,
        summary: "Comedor cuenta con extintores y rutas despejadas; pendiente detector GLP.",
        status: "CON_HALLAZGOS",
      },
    }),
    prisma.inspection.create({
      data: {
        code: "INSP-2026-003",
        environmentId: labSoft.id,
        type: "PROGRAMADA",
        inspectorName: userJefeFci.name,
        inspectorId: userJefeFci.id,
        inspectedAt: new Date("2026-12-04T15:00:00Z"),
        checklistJson: JSON.stringify([
          { item: "Orden y limpieza 5S", status: "CONFORME" },
          { item: "Señalización y Mapa de Riesgos visible", status: "CONFORME" },
          { item: "Tablero eléctrico con diferenciales", status: "CONFORME" },
          { item: "Canaletas de piso fijadas sin riesgo de tropiezo", status: "CONFORME" },
        ]),
        conformityPct: 100,
        findingsCount: 0,
        summary: "Ambiente 100% conforme tras cierre de CAPA-2026-006.",
        status: "CONFORME",
      },
    }),
  ]);

  console.log("Creando Capacitaciones e Inducciones (Ley N° 29783 Art. 35.b)...");
  await Promise.all([
    prisma.trainingSession.create({
      data: {
        code: "CAP-2026-001",
        title: "Identificación de Peligros IPERC (R.M. 050-2013-TR) en Laboratorios",
        topicType: "CAPACITACION_LEY29783",
        instructor: "Especialista SUNAFIL / CSST UNAJ",
        facultyScope: "Todas las Facultades (FCI, FPI, FGEE)",
        scheduledDate: new Date("2026-04-15T10:00:00Z"),
        durationHours: 4,
        targetAudience: "Docentes, Jefes de Laboratorio y Técnicos",
        attendeesCount: 48,
        evaluatedCount: 48,
        avgScore: 17.4,
        status: "EJECUTADA",
        evidenceSummary: "Lista de asistencia firmada (48 asistentes) y evaluación escrita aprobada.",
      },
    }),
    prisma.trainingSession.create({
      data: {
        code: "CAP-2026-002",
        title: "Bioseguridad RC-SBQR y Manejo Seguro de Reactivos Químicos",
        topicType: "ENTRENAMIENTO_PETS",
        instructor: "Comité Técnico de Bioseguridad (RC-SBQR)",
        facultyScope: "FCI — EP Ing. Ambiental / FPI — Alimentarias",
        scheduledDate: new Date("2026-06-20T09:00:00Z"),
        durationHours: 3,
        targetAudience: "Estudiantes ingresantes y tesistas de laboratorio",
        attendeesCount: 112,
        evaluatedCount: 110,
        avgScore: 16.8,
        status: "EJECUTADA",
        evidenceSummary: "Inducción de ingreso 2026-I con actas de compromiso firmadas.",
      },
    }),
    prisma.trainingSession.create({
      data: {
        code: "CAP-2026-003",
        title: "Uso de Extintores, Control de Fugas GLP y Evacuación Multipeligro",
        topicType: "SIMULACRO",
        instructor: "Cuerpo General de Bomberos Juliaca / Brigada UNAJ",
        facultyScope: "Sede La Capilla y Sede Ayabacas",
        scheduledDate: new Date("2026-09-10T15:00:00Z"),
        durationHours: 2.5,
        targetAudience: "Comedor Universitario, brigadistas y comunidad UNAJ",
        attendeesCount: 185,
        evaluatedCount: 160,
        avgScore: 18.1,
        status: "EJECUTADA",
        evidenceSummary: "Simulacro institucional ejecutado con tiempo de evacuación de 2 min 40 s.",
      },
    }),
    prisma.trainingSession.create({
      data: {
        code: "CAP-2026-004",
        title: "Bloqueo/Etiquetado (LOTO), Seguridad Eléctrica y Trabajos en Altura",
        topicType: "CAPACITACION_LEY29783",
        instructor: "Especialista Técnico SST / CSST",
        facultyScope: "FCI (Mecatrónica, Energías) y FPI (Textil, Industrial)",
        scheduledDate: new Date("2026-12-19T09:00:00Z"),
        durationHours: 4,
        targetAudience: "Técnicos de taller y estudiantes de últimos ciclos",
        attendeesCount: 0,
        evaluatedCount: 0,
        status: "PROGRAMADA",
        evidenceSummary: "4ta capacitación obligatoria anual Ley 29783 programada para cierre 2026.",
      },
    }),
  ]);

  console.log("Creando Matriz de Requisitos Legales (ISO 45001:6.1.3)...");
  await Promise.all([
    prisma.legalRequirement.create({
      data: {
        code: "LEG-001",
        normName: "Ley N° 29783 · Art. 35 inc. b)",
        article: "4 Capacitaciones Anuales en SST",
        category: "SST_GENERAL",
        requirement: "Impartir no menos de cuatro (4) capacitaciones al año en materia de seguridad y salud en el trabajo.",
        applicableArea: "Toda la UNAJ (3 Sedes)",
        complianceStatus: "PARCIAL",
        evidence: "3 capacitaciones ejecutadas; 4ta programada para 19/12/2026 (CAP-2026-004).",
        responsible: "CSST UNAJ / Recursos Humanos",
        nextReviewDate: new Date("2026-12-22T00:00:00Z"),
      },
    }),
    prisma.legalRequirement.create({
      data: {
        code: "LEG-002",
        normName: "R.M. N° 050-2013-TR · D.S. 002-2020-TR",
        article: "Matriz IPERC por Puesto de Trabajo y Enfoque de Género",
        category: "SST_GENERAL",
        requirement: "Actualizar anualmente el IPERC por puesto considerando personal vulnerable, gestantes y lactancia.",
        applicableArea: "Laboratorios, Talleres y Oficinas UNAJ",
        complianceStatus: "CUMPLE",
        evidence: "14 matrices activas con puesto de trabajo y revisión CSST en SIG-IPERC.",
        responsible: "Jefes de Laboratorio / CSST",
        nextReviewDate: new Date("2027-06-30T00:00:00Z"),
      },
    }),
    prisma.legalRequirement.create({
      data: {
        code: "LEG-003",
        normName: "Ley N° 30102 · Protección Radiación Solar",
        article: "Art. 2 y 4",
        category: "SST_GENERAL",
        requirement: "Proveer sombra, bloqueador solar y sombreros en actividades expuestas a radiación UV extrema en el Altiplano.",
        applicableArea: "Módulo Fotovoltaico Ayabacas / Campo Ambiental",
        complianceStatus: "CUMPLE",
        evidence: "Malla Raschel UV 90% instalada y horarios ajustados (IPERC-UNAJ-2026-006).",
        responsible: "FCI — EP Ing. Energías Renovables",
        nextReviewDate: new Date("2027-04-01T00:00:00Z"),
      },
    }),
    prisma.legalRequirement.create({
      data: {
        code: "LEG-004",
        normName: "D.S. 027-94-EM · NTP 350.043-1",
        article: "Seguridad en Instalaciones de GLP",
        category: "EMERGENCIA",
        requirement: "Contar con detectores de fuga de gas, corte automático y extintores vigentes en cocinas industriales.",
        applicableArea: "Comedor Universitario (La Capilla)",
        complianceStatus: "NO_CUMPLE",
        evidence: "CAPA-2026-002 vencida; pendiente instalación de detector GLP por DIGA.",
        responsible: "DIGA / Bienestar Universitario",
        nextReviewDate: new Date("2026-12-15T00:00:00Z"),
      },
    }),
    prisma.legalRequirement.create({
      data: {
        code: "LEG-005",
        normName: "SUNEDU CBC III · Reglamento RC-SBQR UNAJ",
        article: "Protocolos de Seguridad y Bioseguridad en Laboratorios",
        category: "SUNEDU_CBC",
        requirement: "Mantener protocolos vigentes, campanas extractoras y lavaojos operativos en laboratorios químicos/biológicos.",
        applicableArea: "Pabellones de Laboratorios Ayabacas",
        complianceStatus: "PARCIAL",
        evidence: "Protocolo RC-SBQR vigente; CAPA-2026-003 de lavaojos en verificación CSST.",
        responsible: "Comité RC-SBQR / Calidad",
        nextReviewDate: new Date("2027-01-15T00:00:00Z"),
      },
    }),
    prisma.legalRequirement.create({
      data: {
        code: "LEG-006",
        normName: "Ley N° 29783 · Art. 19 inc. d) y Art. 75 · D.S. 005-2012-TR Art. 32 inc. c) y Art. 77",
        article: "Participación Trabajadores/CSST y Exhibición Pública del IPERC",
        category: "SST_GENERAL",
        requirement: "Garantizar la consulta y participación de trabajadores y del CSST en la identificación de peligros y exhibir el IPERC aprobado en lugar visible.",
        applicableArea: "Todas las Sedes, Laboratorios y Talleres",
        complianceStatus: "CUMPLE",
        evidence: "Portal de exhibición pública para Comunidad, carteles QR por ambiente y actas del CSST.",
        responsible: "CSST / Jefaturas de Área",
        nextReviewDate: new Date("2027-06-30T00:00:00Z"),
      },
    }),
    prisma.legalRequirement.create({
      data: {
        code: "LEG-007",
        normName: "ISO 45001:2018 · Cláusulas 6.1.2, 8.1.2 y 9.1",
        article: "Jerarquía de Controles, Monitoreo Mensual y Revisión Semestral",
        category: "SST_GENERAL",
        requirement: "Aplicar jerarquía de 5 controles, auditorías/inspecciones mensuales, seguimiento trimestral (meta preventiva ≥ 30%) y revisión semestral de riesgos.",
        applicableArea: "Sistema Integrado de Gestión (SIG-SST)",
        complianceStatus: "CUMPLE",
        evidence: "Motor determinista dual (R.M. 050 + 5x5 Umbral R ≥ 15), módulo de inspecciones, estadísticas IF/IG/IA y trazabilidad CAPA.",
        responsible: "Dirección de Gestión de la Calidad / CSST",
        nextReviewDate: new Date("2027-06-30T00:00:00Z"),
      },
    }),
  ]);

  console.log("Creando Actas del CSST (ISO 45001:5.4 / D.S. 005-2012-TR Art. 42)...");
  await Promise.all([
    prisma.csstMeeting.create({
      data: {
        code: "ACTA-CSST-2026-010",
        sessionNumber: 10,
        sessionType: "ORDINARIA",
        meetingDate: new Date("2026-10-28T15:00:00Z"),
        quorumCount: 7,
        totalMembers: 8,
        presidentName: CSST_GOVERNANCE_DEFAULTS.presidentRole,
        secretaryName: CSST_GOVERNANCE_DEFAULTS.secretaryRole,
        agenda: "1. Revisión semestral de matrices IPERC 2026-II de Ayabacas.\n2. Seguimiento a guardas de Taller Textil y lavaojos Lab. Ambiental.",
        agreements: "Acuerdo 01: Aprobar matriz IPERC-UNAJ-2026-001 condicionada a mantenimiento de lavaojos.\nAcuerdo 02: Solicitar a DIGA prioridad presupuestal para electroválvula GLP del Comedor.",
        status: "APROBADA",
      },
    }),
    prisma.csstMeeting.create({
      data: {
        code: "ACTA-CSST-2026-011",
        sessionNumber: 11,
        sessionType: "ORDINARIA",
        meetingDate: new Date("2026-11-26T15:00:00Z"),
        quorumCount: 8,
        totalMembers: 8,
        presidentName: CSST_GOVERNANCE_DEFAULTS.presidentRole,
        secretaryName: CSST_GOVERNANCE_DEFAULTS.secretaryRole,
        agenda: "1. Evaluación de cuasi-accidente en cardadora textil.\n2. Programa de 4ta capacitación anual Ley 29783 y objetivos trimestrales SST.",
        agreements: "Acuerdo 01: Mantener restringido el uso de cardadora hasta cierre verificado de CAPA-2026-001.\nAcuerdo 02: Programar capacitación LOTO y Altura para el 19/12/2026.",
        status: "APROBADA",
      },
    }),
  ]);

  console.log("Creando Estadísticas Mensuales SST (IF, IG, IA — R.M. 050-2013-TR)...");
  const statInputs = [
    { period: "2026-08", year: 2026, month: 8, exposedWorkers: 420, hoursWorked: 67200, disablingInjuries: 0, daysLost: 0, fatalities: 0, incidentsCount: 1, notes: "Periodo vacacional / mantenimiento preventivo." },
    { period: "2026-09", year: 2026, month: 9, exposedWorkers: 1850, hoursWorked: 296000, disablingInjuries: 1, daysLost: 4, fatalities: 0, incidentsCount: 2, notes: "1 accidente leve en taller con 4 días de descanso médico." },
    { period: "2026-10", year: 2026, month: 10, exposedWorkers: 1890, hoursWorked: 302400, disablingInjuries: 0, daysLost: 0, fatalities: 0, incidentsCount: 1, notes: "Cero accidentes incapacitantes." },
    { period: "2026-11", year: 2026, month: 11, exposedWorkers: 1890, hoursWorked: 302400, disablingInjuries: 0, daysLost: 0, fatalities: 0, incidentsCount: 2, notes: "1 cuasi-accidente reportado por QR en Taller Textil (CAPA activa)." },
  ];
  for (const s of statInputs) {
    const idx = computeSafetyIndices(s);
    await prisma.monthlySafetyStat.create({
      data: {
        ...s,
        freqIndex: idx.freqIndex,
        sevIndex: idx.sevIndex,
        accIndex: idx.accIndex,
      },
    });
  }

  console.log("Inicializando secuencias atómicas...");
  await prisma.sequence.createMany({
    data: [
      { key: "IPERC-UNAJ-2026", value: createdIpercs.length },
      { key: "CAPA-2026", value: 6 },
      { key: "REP-UNAJ-2026", value: 4 },
      { key: "INSP-2026", value: 3 },
      { key: "CAP-2026", value: 4 },
      { key: "ACTA-CSST-2026", value: 11 },
      { key: "LEG", value: 7 },
    ],
  });

  console.log("Registrando trazabilidad inicial en AuditLog...");
  await prisma.auditLog.createMany({
    data: [
      {
        actorId: userCsst.id,
        actorName: userCsst.name,
        actorRole: userCsst.role,
        action: "APPROVE_IPERC",
        entityType: "IPERC",
        entityId: "IPERC-UNAJ-2026-001",
        summary:
          "Aprobó matriz IPERC de Laboratorio de Química Ambiental (riesgo efectivo 27 hasta verificación de CAPA-2026-003).",
      },
      {
        actorId: userCsst.id,
        actorName: userCsst.name,
        actorRole: userCsst.role,
        action: "OBSERVE_IPERC",
        entityType: "IPERC",
        entityId: "IPERC-UNAJ-2026-014",
        summary:
          "Observó matriz IPERC de Transporte Intersedes solicitando programa de mantenimiento preventivo de frenos.",
      },
      {
        actorId: userCsst.id,
        actorName: userCsst.name,
        actorRole: userCsst.role,
        action: "VERIFY_CAPA",
        entityType: "CAPA",
        entityId: "CAPA-2026-006",
        summary:
          "Verificó eficacia en campo y cerró CAPA de canaletas en Laboratorio de Software.",
      },
      {
        actorName: "Reporte Anónimo (Comunidad UNAJ)",
        actorRole: "ESTUDIANTE",
        action: "CREATE_INCIDENT_QR",
        entityType: "INCIDENTE",
        entityId: "REP-UNAJ-2026-002",
        summary:
          "Reportó cuasi-accidente en cardadora sin guarda mediante QR anónimo en TAL-TEX-01.",
      },
    ],
  });

  console.log("Seed SIG-IPERC UNAJ (Sprint A+B) completado con éxito.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
